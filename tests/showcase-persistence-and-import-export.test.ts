import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SAVED_SHOWCASES,
  getSavedShowcases,
  saveShowcase,
  deleteShowcase,
  renameShowcase,
  exportShowcaseToJSON,
  importShowcaseFromJSON,
  saveActiveShowcaseState,
  getActiveShowcaseState,
  type SavedShowcase,
} from "../lib/showcase-storage";

// Mock localStorage for Node test environment
const mockStorage: Record<string, string> = {};
(globalThis as any).window = globalThis;
(globalThis as any).localStorage = {
  getItem: (key: string) => mockStorage[key] || null,
  setItem: (key: string, value: string) => {
    mockStorage[key] = value;
  },
  removeItem: (key: string) => {
    delete mockStorage[key];
  },
  clear: () => {
    for (const k of Object.keys(mockStorage)) delete mockStorage[k];
  },
  length: 0,
  key: () => null,
};

const fullTeamShowcaseConfig: Omit<SavedShowcase, "id" | "createdAt" | "updatedAt" | "schemaVersion"> = {
  title: "Mavuika 8-Character Showcase",
  dps: {
    charName: "Mavuika",
    charLv: 90,
    ascension: 6,
    weaponId: "a-thousand-blazing-suns",
    weaponLevel: 90,
    weaponAscension: 6,
    refinement: 1,
    cons: [true, true, true, true, true, true],
    talentLevels: { na: 10, skill: 10, burst: 13 },
    pieces: ["obsidian-codex", "obsidian-codex", "obsidian-codex", "obsidian-codex", "gladiator"],
    scaleStat: "atk",
    statRaws: { atk: "3200", em: "180", critRate: "65", critDmg: "250" },
    enabled: { "mavuika-a1": true, "mavuika-a4": true },
    effectState: {
      "weaponfx-a-thousand-blazing-suns-self-base": {
        stacks: 0,
        flags: { "Nightsoul's Blessing": true },
      },
    },
    weaponEffectToggles: { "blazing-atk": true },
    fightingSpirit: 200,
    baseline: "burst",
  },
  supports: [
    // Slot 0: Active Support 1
    {
      id: "m0",
      charName: "Bennett",
      charId: "bennett",
      weaponId: "aquila-favonia",
      weaponLevel: 90,
      weaponAscension: 6,
      weaponBaseAtk: 674,
      refinement: 1,
      cons: [true, true, true, true, true, true],
      level: 90,
      ascension: 6,
      talentLevels: { na: 1, skill: 1, burst: 13 },
      pieces: ["noblesse-oblige", "noblesse-oblige", "noblesse-oblige", "noblesse-oblige", ""],
      enabled: { "bennett-burst": true },
      stats: { atk: 1200, baseAtk: 191 },
      statRaws: { atk: "1200" },
      isOptional: false,
      role: "support",
    },
    // Slot 1: Active Support 2
    {
      id: "m1",
      charName: "Xilonen",
      charId: "xilonen",
      weaponId: "peak-patrol-song",
      weaponLevel: 90,
      weaponAscension: 6,
      weaponBaseAtk: 542,
      refinement: 1,
      cons: [true, true, false, false, false, false],
      level: 90,
      ascension: 6,
      talentLevels: { na: 1, skill: 10, burst: 10 },
      pieces: ["scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", ""],
      enabled: { "xilonen-c2": true },
      stats: { def: 3200 },
      isOptional: false,
      role: "support",
    },
    // Slot 2: Active Support 3
    {
      id: "m2",
      charName: "Citlali",
      charId: "citlali",
      weaponId: "starcallers-watch",
      weaponLevel: 90,
      weaponAscension: 6,
      weaponBaseAtk: 542,
      refinement: 1,
      cons: [true, true, false, false, false, false],
      level: 90,
      ascension: 6,
      talentLevels: { na: 1, skill: 10, burst: 10 },
      pieces: ["scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", ""],
      enabled: { "citlali-a4": true },
      stats: { em: 950 },
      isOptional: false,
      role: "support",
    },
    // Slot 3: Optional Support 1 (Charlotte with TTDS R5)
    {
      id: "m3",
      charName: "Charlotte",
      charId: "charlotte",
      weaponId: "thrilling-tales-of-dragon-slayers",
      weaponLevel: 90,
      weaponAscension: 6,
      weaponBaseAtk: 401,
      refinement: 5,
      cons: [false, false, false, false, false, false],
      level: 90,
      ascension: 6,
      talentLevels: { na: 1, skill: 8, burst: 8 },
      pieces: ["ocean-hued-clam", "ocean-hued-clam", "ocean-hued-clam", "ocean-hued-clam", ""],
      enabled: { "weaponfx-thrilling-tales": true },
      stats: { atk: 1800, er: 220 },
      statRaws: { atk: "1800", er: "220" },
      isOptional: true,
      role: "optional",
    },
    // Slot 4: Optional Support 2 (Nahida)
    {
      id: "m4",
      charName: "Nahida",
      charId: "nahida",
      weaponId: "a-thousand-floating-dreams",
      weaponLevel: 90,
      weaponAscension: 6,
      weaponBaseAtk: 542,
      refinement: 1,
      cons: [true, true, false, false, false, false],
      level: 90,
      ascension: 6,
      talentLevels: { na: 1, skill: 10, burst: 10 },
      pieces: ["deepwood-memories", "deepwood-memories", "deepwood-memories", "deepwood-memories", ""],
      enabled: { "nahida-a1": true, "nahida-c2": true },
      stats: { em: 1000 },
      isOptional: true,
      role: "optional",
    },
    // Slot 5: Optional Support 3 (Sucrose)
    {
      id: "m5",
      charName: "Sucrose",
      charId: "sucrose",
      weaponId: "sacrificial-fragments",
      weaponLevel: 90,
      weaponAscension: 6,
      weaponBaseAtk: 454,
      refinement: 5,
      cons: [true, true, true, true, true, true],
      level: 90,
      ascension: 6,
      talentLevels: { na: 1, skill: 9, burst: 9 },
      pieces: ["viridescent-venerer", "viridescent-venerer", "viridescent-venerer", "viridescent-venerer", ""],
      enabled: { "sucrose-a1": true, "sucrose-a4": true },
      stats: { em: 850 },
      isOptional: true,
      role: "optional",
    },
    // Slot 6: Optional Support 4 (Lisa)
    {
      id: "m6",
      charName: "Lisa",
      charId: "lisa",
      weaponId: "the-widsith",
      weaponLevel: 90,
      weaponAscension: 6,
      weaponBaseAtk: 510,
      refinement: 5,
      cons: [false, false, false, false, false, false],
      level: 90,
      ascension: 6,
      talentLevels: { na: 1, skill: 6, burst: 9 },
      pieces: ["noblesse-oblige", "noblesse-oblige", "noblesse-oblige", "noblesse-oblige", ""],
      enabled: { "lisa-a4": true },
      stats: { em: 400 },
      effectState: {
        "weaponfx-the-widsith-self-base": {
          stacks: 0,
          flags: {},
          widsithNote: "aria",
        },
      },
      isOptional: true,
      role: "optional",
    },
    // Slot 7: Optional Support 5 (Razor)
    {
      id: "m7",
      charName: "Razor",
      charId: "razor",
      weaponId: "wolfs-gravestone",
      weaponLevel: 90,
      weaponAscension: 6,
      weaponBaseAtk: 608,
      refinement: 1,
      cons: [true, true, true, true, false, false],
      level: 90,
      ascension: 6,
      talentLevels: { na: 10, skill: 10, burst: 10 },
      pieces: ["gladiators-finale", "gladiators-finale", "gladiators-finale", "gladiators-finale", ""],
      enabled: { "razor-c4": true },
      stats: { atk: 2400 },
      isOptional: true,
      role: "optional",
    },
  ],
  transferredBuffs: [
    {
      id: "tb-ttds-charlotte",
      sourceCharName: "Charlotte",
      sourceWeaponOrKit: "Thrilling Tales of Dragon Slayers",
      targetCharId: "main-dps",
      name: "TTDS R5 Heritage",
      desc: "+48% ATK transferred to active character",
      value: { atkPct: 48 },
      duration: 10,
      remainingDuration: 10,
      active: true,
    },
  ],
  enemy: {
    id: "ichcahuipilli",
    name: "Ichcahuipilli",
    level: 90,
    hp: 5000000,
    resMap: { pyro: 10, cryo: 10, hydro: 10, electro: 10, anemo: 10, geo: 10, dendro: 10 },
    coopPlayerCount: 1,
    stateId: "aegis",
    stacks: 15,
    dmgType: "elemental",
    resPhys: 10,
  },
  reaction: {
    aura: "cryo",
    triggerElement: "pyro",
    selectedReactionId: "melt",
    enabled: true,
    reactionCore: false,
  },
  food: {
    foodPick: {
      attack: "adeptus-temptation",
      defense: "golden-crab",
    },
    potionPick: "flaming-essential-oil",
  },
  customStats: { atkPct: 20 },
};

test("Test A & B: Full Team Save & Load Preserves DPS + 3 Active + 5 Optional Members", () => {
  localStorage.clear();

  const saveRes = saveShowcase(fullTeamShowcaseConfig);
  assert.equal(saveRes.success, true);
  const savedId = saveRes.showcase!.id;

  const showcases = getSavedShowcases();
  assert.equal(showcases.length, 1);
  const loaded = showcases.find((s) => s.id === savedId);
  assert.ok(loaded, "Saved showcase must be loadable");

  // Verify Main DPS
  assert.equal(loaded.dps.charName, "Mavuika");
  assert.equal(loaded.dps.charLv, 90);
  assert.equal(loaded.dps.weaponId, "a-thousand-blazing-suns");
  assert.equal(loaded.dps.fightingSpirit, 200);

  // Verify All 8 Support Members (3 Active + 5 Optional)
  assert.equal(loaded.supports.length, 8, "All 8 support members must be preserved");

  const expectedNames = [
    "Bennett",
    "Xilonen",
    "Citlali",
    "Charlotte",
    "Nahida",
    "Sucrose",
    "Lisa",
    "Razor",
  ];
  const actualNames = loaded.supports.map((s) => s.charName);
  assert.deepEqual(actualNames, expectedNames, "Member slot ordering must remain intact");

  // Verify Active vs Optional flags
  assert.equal(loaded.supports[0].isOptional, false);
  assert.equal(loaded.supports[1].isOptional, false);
  assert.equal(loaded.supports[2].isOptional, false);
  assert.equal(loaded.supports[3].isOptional, true);
  assert.equal(loaded.supports[4].isOptional, true);
  assert.equal(loaded.supports[5].isOptional, true);
  assert.equal(loaded.supports[6].isOptional, true);
  assert.equal(loaded.supports[7].isOptional, true);
});

test("Test C: Optional Character Full Configuration Preservation (Charlotte TTDS R5)", () => {
  localStorage.clear();

  const saved = saveShowcase(fullTeamShowcaseConfig).showcase!;
  const charlotte = saved.supports.find((s) => s.charName === "Charlotte");
  assert.ok(charlotte, "Charlotte must exist in saved showcase");

  assert.equal(charlotte.level, 90);
  assert.equal(charlotte.ascension, 6);
  assert.equal(charlotte.weaponId, "thrilling-tales-of-dragon-slayers");
  assert.equal(charlotte.weaponLevel, 90);
  assert.equal(charlotte.refinement, 5);
  assert.deepEqual(charlotte.pieces, ["ocean-hued-clam", "ocean-hued-clam", "ocean-hued-clam", "ocean-hued-clam", ""]);
  assert.equal(charlotte.enabled["weaponfx-thrilling-tales"], true);
  assert.equal(charlotte.statRaws?.atk, "1800");
  assert.equal(charlotte.statRaws?.er, "220");
});

test("Test D: Optional Character Runtime State & Note Selector (Lisa Widsith Aria)", () => {
  localStorage.clear();

  const saved = saveShowcase(fullTeamShowcaseConfig).showcase!;
  const lisa = saved.supports.find((s) => s.charName === "Lisa");
  assert.ok(lisa, "Lisa must exist in saved showcase");

  assert.equal(lisa.weaponId, "the-widsith");
  assert.equal(lisa.refinement, 5);
  assert.equal(lisa.effectState?.["weaponfx-the-widsith-self-base"]?.widsithNote, "aria");
  assert.equal(lisa.enabled["lisa-a4"], true);
});

test("Test E: Active Party Separation (Optional characters remain optional)", () => {
  localStorage.clear();

  const saved = saveShowcase(fullTeamShowcaseConfig).showcase!;
  const activeSupports = saved.supports.slice(0, 3);
  const optionalSupports = saved.supports.slice(3);

  assert.equal(activeSupports.length, 3);
  assert.equal(optionalSupports.length, 5);

  for (const s of activeSupports) {
    assert.equal(s.isOptional, false, `${s.charName} must be an active support`);
  }
  for (const s of optionalSupports) {
    assert.equal(s.isOptional, true, `${s.charName} must be an optional/bench support`);
  }
});

test("Test F: Transferred Buff System Persistence across Save/Load", () => {
  localStorage.clear();

  const saved = saveShowcase(fullTeamShowcaseConfig).showcase!;
  assert.ok(Array.isArray(saved.transferredBuffs));
  assert.equal(saved.transferredBuffs.length, 1);

  const ttds = saved.transferredBuffs[0];
  assert.equal(ttds.sourceCharName, "Charlotte");
  assert.equal(ttds.sourceWeaponOrKit, "Thrilling Tales of Dragon Slayers");
  assert.equal(ttds.targetCharId, "main-dps");
  assert.equal(ttds.value.atkPct, 48);
  assert.equal(ttds.active, true);
});

test("Test G: Refresh Persistence (saveActiveShowcaseState / getActiveShowcaseState)", () => {
  localStorage.clear();

  // Simulate active showcase auto-persistence
  saveActiveShowcaseState(fullTeamShowcaseConfig);

  const activeRestored = getActiveShowcaseState();
  assert.ok(activeRestored);
  assert.equal(activeRestored.dps.charName, "Mavuika");
  assert.equal(activeRestored.supports.length, 8);
  assert.equal(activeRestored.transferredBuffs.length, 1);
  assert.equal(activeRestored.enemy.stacks, 15);
});

test("Test H: Export & Import Full Team JSON Symmetry", () => {
  localStorage.clear();

  const saved = saveShowcase(fullTeamShowcaseConfig).showcase!;
  const exportedJSON = exportShowcaseToJSON(saved);

  assert.ok(exportedJSON.includes('"schemaVersion": 1'));
  assert.ok(exportedJSON.includes('"Charlotte"'));
  assert.ok(exportedJSON.includes('"thrilling-tales-of-dragon-slayers"'));
  assert.ok(exportedJSON.includes('"fightingSpirit": 200'));

  // Import into a clean session
  localStorage.clear();
  const importResult = importShowcaseFromJSON(exportedJSON);
  assert.equal(importResult.success, true);
  assert.ok(importResult.showcase);

  const sc = importResult.showcase;
  assert.equal(sc.dps.charName, "Mavuika");
  assert.equal(sc.dps.fightingSpirit, 200);
  assert.equal(sc.supports.length, 8);

  const charlotte = sc.supports.find((s) => s.charName === "Charlotte");
  assert.ok(charlotte);
  assert.equal(charlotte.weaponId, "thrilling-tales-of-dragon-slayers");
  assert.equal(charlotte.refinement, 5);
  assert.equal(charlotte.isOptional, true);

  const lisa = sc.supports.find((s) => s.charName === "Lisa");
  assert.ok(lisa);
  assert.equal(lisa.effectState?.["weaponfx-the-widsith-self-base"]?.widsithNote, "aria");
});

test("Test I: 4-Showcase Storage Limit with Multi-Member Snapshots", () => {
  localStorage.clear();

  for (let i = 1; i <= 4; i++) {
    const res = saveShowcase({
      ...fullTeamShowcaseConfig,
      title: `Multi-Member Build ${i}`,
      dps: { ...fullTeamShowcaseConfig.dps, charLv: 80 + i },
    });
    assert.equal(res.success, true);
  }

  const all = getSavedShowcases();
  assert.equal(all.length, MAX_SAVED_SHOWCASES);
  for (let i = 0; i < 4; i++) {
    assert.equal(all[i].supports.length, 8);
    assert.equal(all[i].dps.charLv, 81 + i);
  }

  // 5th attempt must fail gracefully
  const overflow = saveShowcase({
    ...fullTeamShowcaseConfig,
    title: "Build 5 Overflow",
  });
  assert.equal(overflow.success, false);
  assert.ok(overflow.error?.includes("Limit reached"));
});

test("Test J: Backward Compatibility with Legacy 3-Support JSON", () => {
  localStorage.clear();

  const legacyJSON = JSON.stringify({
    appName: "Lunette Genshin Showcase",
    schemaVersion: 1,
    showcase: {
      title: "Legacy Vape Showcase",
      dps: {
        charName: "Hu Tao",
        charLv: 90,
        weaponId: "staff-of-homa",
        refinement: 1,
        cons: [false, false, false, false, false, false],
        talentLevels: { na: 10, skill: 10, burst: 10 },
        pieces: ["", "", "", "", ""],
        scaleStat: "hp",
        statRaws: {},
      },
      supports: [
        {
          id: "m0",
          charName: "Xingqiu",
          weaponId: "sacrificial-sword",
          refinement: 5,
          cons: [true, true, true, true, true, true],
          level: 90,
          pieces: ["", "", "", "", ""],
          enabled: {},
        },
      ],
      enemy: {
        id: "normal",
        name: "Standard",
        level: 90,
        hp: 1000000,
        resMap: {},
        coopPlayerCount: 1,
      },
      reaction: {
        aura: "hydro",
        triggerElement: "pyro",
        selectedReactionId: "vaporize",
        enabled: true,
      },
    },
  });

  const importRes = importShowcaseFromJSON(legacyJSON);
  assert.equal(importRes.success, true);
  assert.ok(importRes.showcase);
  assert.equal(importRes.showcase.dps.charName, "Hu Tao");
  assert.equal(importRes.showcase.supports.length, 1);
  assert.deepEqual(importRes.showcase.transferredBuffs, []);
});
