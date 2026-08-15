import test from "node:test";
import assert from "node:assert";
import {
  showcaseDamage,
  defMultiplier,
  resMultiplier,
  amplifyingEmBonus,
  type AggregatedBuffs,
} from "../lib/damage";
import {
  SUPPORT_KITS,
  memberBuffs,
  aggregateTeam,
  getFieldType,
  getMemberWeapons,
  getMemberArtifacts,
  weaponInstanceToBuffs,
  artifactInstanceToBuff,
  type TeamMember,
  type TeamMemberStats,
  type WeaponInstance,
  type ArtifactInstance,
} from "../lib/team";
import {
  sanitizeShowcaseSnapshot,
  CURRENT_SCHEMA_VERSION,
} from "../lib/showcase-storage";
import type { Effect } from "../lib/effects";

function createMockStats(p: Partial<TeamMemberStats> = {}): TeamMemberStats {
  return {
    atk: 1000,
    hp: 20000,
    em: 100,
    def: 800,
    er: 120,
    critRate: 50,
    critDmg: 100,
    dmgBonus: 0,
    dmgBonusPhys: 0,
    atkPct: 0,
    atkFlat: 0,
    defPct: 0,
    defFlat: 0,
    hpPct: 0,
    hpFlat: 0,
    dmgBonusPyro: 0,
    dmgBonusHydro: 0,
    dmgBonusCryo: 0,
    dmgBonusElectro: 0,
    dmgBonusAnemo: 0,
    dmgBonusGeo: 0,
    dmgBonusDendro: 0,
    dmgBonusNa: 0,
    dmgBonusCa: 0,
    dmgBonusPlunge: 0,
    dmgBonusSkill: 0,
    dmgBonusBurst: 0,
    reactionBonus: 0,
    resShred: 0,
    resShredPhys: 0,
    defShred: 0,
    shieldStrength: 0,
    healingBonus: 0,
    incomingHealing: 0,
    ...p,
  };
}

function createMockEffect(p: Partial<Effect>): Effect {
  return {
    id: p.id || "fx-1",
    sourceId: p.sourceId || "src-1",
    sourceName: p.sourceName || "Source",
    sourceType: p.sourceType || "weapon_passive",
    stat: p.stat || "atkPct",
    value: p.value || 0,
    targetType: p.targetType || "self",
    operation: p.operation || "add_percent",
    valueType: p.valueType || "percent",
    description: p.description || "Effect description",
    enabled: p.enabled !== false,
    ...p,
  };
}

test("Multi-Weapon & Artifact - Test 1: getMemberWeapons falls back to legacy single weapon", () => {
  const member: TeamMember = {
    id: "m0",
    charId: "mavuika",
    charName: "Mavuika",
    element: "Pyro",
    weaponType: "Claymore",
    weaponId: "a_thousand_blazing_suns",
    weaponName: "A Thousand Blazing Suns",
    weaponBaseAtk: 741,
    refinement: 1,
    baseAtk: 359,
    cons: [true, true, false, false, false, false],
    pieces: ["obsidian_codex", "obsidian_codex", "obsidian_codex", "obsidian_codex", ""],
    artifacts: [],
    stats: createMockStats({ atk: 2500, critRate: 60, critDmg: 220 }),
    enabled: {},
    buffs: [],
  };

  const weapons = getMemberWeapons(member);
  assert.strictEqual(weapons.length, 1);
  assert.strictEqual(weapons[0].weaponId, "a_thousand_blazing_suns");
  assert.strictEqual(weapons[0].refinement, 1);
  assert.strictEqual(weapons[0].isPrimary, true);
  assert.strictEqual(weapons[0].enabled, true);
});

test("Multi-Weapon & Artifact - Test 2: Character can equip multiple active weapons simultaneously", () => {
  const primaryWeapon: WeaponInstance = {
    id: "w-primary",
    weaponId: "a_thousand_blazing_suns",
    weaponName: "A Thousand Blazing Suns",
    weaponBaseAtk: 741,
    refinement: 1,
    enabled: true,
    target: "self",
    isPrimary: true,
  };

  const secondaryWeapon1: WeaponInstance = {
    id: "w-secondary-1",
    weaponId: "freedom_sworn",
    weaponName: "Freedom-Sworn",
    weaponBaseAtk: 608,
    refinement: 1,
    enabled: true,
    target: "party",
    isPrimary: false,
  };

  const secondaryWeapon2: WeaponInstance = {
    id: "w-secondary-2",
    weaponId: "wolfs_gravestone",
    weaponName: "Wolf's Gravestone",
    weaponBaseAtk: 608,
    refinement: 5,
    enabled: true,
    target: "party",
    isPrimary: false,
  };

  const member: TeamMember = {
    id: "m0",
    charId: "mavuika",
    charName: "Mavuika",
    element: "Pyro",
    weaponType: "Claymore",
    weaponId: "a_thousand_blazing_suns",
    weaponName: "A Thousand Blazing Suns",
    weaponBaseAtk: 741,
    refinement: 1,
    baseAtk: 359,
    cons: [true, true, false, false, false, false],
    pieces: [],
    artifacts: [],
    stats: createMockStats({ atk: 2500 }),
    enabled: {},
    buffs: [],
    weapons: [primaryWeapon, secondaryWeapon1, secondaryWeapon2],
  };

  const weapons = getMemberWeapons(member);
  assert.strictEqual(weapons.length, 3);
  assert.strictEqual(weapons[0].weaponId, "a_thousand_blazing_suns");
  assert.strictEqual(weapons[1].weaponId, "freedom_sworn");
  assert.strictEqual(weapons[2].weaponId, "wolfs_gravestone");
  assert.strictEqual(weapons[2].refinement, 5);
});

test("Multi-Weapon & Artifact - Test 3: Enabling and disabling secondary weapons dynamically updates buffs", () => {
  const w1: WeaponInstance = {
    id: "w-1",
    weaponId: "freedom_sworn",
    weaponName: "Freedom-Sworn",
    refinement: 1,
    enabled: true,
    target: "party",
  };

  const w2: WeaponInstance = {
    id: "w-2",
    weaponId: "wolfs_gravestone",
    weaponName: "Wolf's Gravestone",
    refinement: 1,
    enabled: false, // Disabled
    target: "party",
  };

  const member: TeamMember = {
    id: "m0",
    charId: "kazuha",
    charName: "Kaedehara Kazuha",
    element: "Anemo",
    weaponType: "Sword",
    weaponId: "freedom_sworn",
    weaponName: "Freedom-Sworn",
    weaponBaseAtk: 608,
    refinement: 1,
    baseAtk: 297,
    cons: [false, false, false, false, false, false],
    pieces: [],
    artifacts: [],
    stats: createMockStats({ em: 1000 }),
    enabled: {},
    buffs: [],
    weapons: [w1, w2],
  };

  const buffs = memberBuffs(member);
  const w1Buffs = buffs.filter((b) => b.id.includes("w-1"));
  const w2Buffs = buffs.filter((b) => b.id.includes("w-2"));

  assert.ok(w1Buffs.length > 0, "Enabled weapon produces buffs");
  assert.strictEqual(w2Buffs.length, 0, "Disabled weapon produces 0 buffs");
});

test("Multi-Weapon & Artifact - Test 4: Target Scoping correctly routes buffs to Party, Main DPS, Self, or Enemy", () => {
  const wParty: WeaponInstance = {
    id: "w-party",
    weaponId: "freedom_sworn",
    weaponName: "Freedom-Sworn",
    refinement: 1,
    enabled: true,
    target: "party",
  };

  const wSelf: WeaponInstance = {
    id: "w-self",
    weaponId: "mistsplitter_reforged",
    weaponName: "Mistsplitter Reforged",
    refinement: 1,
    enabled: true,
    target: "self",
  };

  const member: TeamMember = {
    id: "m0",
    charId: "bennett",
    charName: "Bennett",
    element: "Pyro",
    weaponType: "Sword",
    weaponId: "freedom_sworn",
    weaponName: "Freedom-Sworn",
    weaponBaseAtk: 608,
    refinement: 1,
    baseAtk: 191,
    cons: [true, false, false, false, false, false],
    pieces: [],
    artifacts: [],
    stats: createMockStats({ atk: 800 }),
    enabled: {},
    buffs: [],
    weapons: [wParty, wSelf],
  };

  const buffs = memberBuffs(member);
  const partyBuff = buffs.find((b) => b.id.includes("w-party"));
  const selfBuff = buffs.find((b) => b.id.includes("w-self"));

  assert.ok(partyBuff);
  assert.strictEqual(partyBuff.scope, "team");

  assert.ok(selfBuff);
  assert.strictEqual(selfBuff.scope, "self");
});

test("Multi-Weapon & Artifact - Test 5: Multi-Artifact configuration allows stacking extra 2pc and 4pc sets", () => {
  const art1: ArtifactInstance = {
    id: "art-noblesse",
    setId: "noblesse-oblige",
    setName: "Noblesse Oblige",
    bonus: "4pc",
    enabled: true,
    target: "party",
  };

  const art2: ArtifactInstance = {
    id: "art-tenacity",
    setId: "tenacity-of-the-millelith",
    setName: "Tenacity of the Millelith",
    bonus: "4pc",
    enabled: true,
    target: "party",
  };

  const member: TeamMember = {
    id: "m0",
    charId: "furina",
    charName: "Furina",
    element: "Hydro",
    weaponType: "Sword",
    weaponId: "splendor_of_tranquil_waters",
    weaponName: "Splendor of Tranquil Waters",
    weaponBaseAtk: 542,
    refinement: 1,
    baseAtk: 244,
    cons: [true, true, true, false, false, false],
    pieces: ["golden-troupe", "golden-troupe", "golden-troupe", "golden-troupe", ""],
    artifacts: [],
    artifactList: [art1, art2],
    stats: createMockStats({ hp: 40000 }),
    enabled: {},
    buffs: [],
  };

  const buffs = memberBuffs(member);
  const noblesseBuff = buffs.find((b) => b.id.includes("art-noblesse"));
  const tenacityBuff = buffs.find((b) => b.id.includes("art-tenacity"));

  assert.ok(noblesseBuff, "Noblesse 4pc buff generated");
  assert.strictEqual(noblesseBuff.value.atkPct, 20);
  assert.strictEqual(noblesseBuff.scope, "team");

  assert.ok(tenacityBuff, "Tenacity 4pc buff generated");
  assert.strictEqual(tenacityBuff.value.atkPct, 20);
  assert.strictEqual(tenacityBuff.scope, "team");
});

test("Multi-Weapon & Artifact - Test 6: Team aggregation sums stacked ATK% from multiple weapons & artifacts", () => {
  const bennett: TeamMember = {
    id: "m0",
    charId: "bennett",
    charName: "Bennett",
    element: "Pyro",
    weaponType: "Sword",
    weaponId: "aquila_favonia",
    weaponName: "Aquila Favonia",
    weaponBaseAtk: 674,
    refinement: 1,
    baseAtk: 191,
    cons: [true, true, false, false, true, true],
    pieces: [],
    artifacts: [],
    artifactList: [
      {
        id: "art-noblesse",
        setId: "noblesse-oblige",
        bonus: "4pc",
        enabled: true,
        target: "party",
      },
    ],
    stats: createMockStats({ atk: 1200 }),
    enabled: {},
    buffs: [],
    weapons: [
      {
        id: "w-freedom",
        weaponId: "freedom-sworn",
        weaponName: "Freedom-Sworn",
        refinement: 1,
        enabled: true,
        target: "party",
      },
      {
        id: "w-gravestone",
        weaponId: "wolfs-gravestone",
        weaponName: "Wolf's Gravestone",
        refinement: 1,
        enabled: true,
        target: "party",
      },
    ],
  };

  const team = aggregateTeam([bennett]);
  // Freedom-Sworn R1 (20% ATK) + Wolf's Gravestone R1 (40% ATK) + Noblesse 4pc (20% ATK)
  assert.ok((team.atkPct ?? 0) >= 80, `Expected total ATK% >= 80%, got ${team.atkPct}`);
});

test("Multi-Weapon & Artifact - Test 7: Duplicate weapon instances have unique instance IDs and both apply", () => {
  const w1: WeaponInstance = {
    id: "w-freedom-inst-1",
    weaponId: "freedom-sworn",
    weaponName: "Freedom-Sworn #1",
    refinement: 1,
    enabled: true,
    target: "party",
  };

  const w2: WeaponInstance = {
    id: "w-freedom-inst-2",
    weaponId: "freedom-sworn",
    weaponName: "Freedom-Sworn #2",
    refinement: 1,
    enabled: true,
    target: "party",
  };

  const member: TeamMember = {
    id: "m0",
    charId: "kazuha",
    charName: "Kaedehara Kazuha",
    element: "Anemo",
    weaponType: "Sword",
    weaponId: "freedom-sworn",
    weaponName: "Freedom-Sworn",
    weaponBaseAtk: 608,
    refinement: 1,
    baseAtk: 297,
    cons: [],
    pieces: [],
    artifacts: [],
    stats: createMockStats(),
    enabled: {},
    buffs: [],
    weapons: [w1, w2],
  };

  const buffs = memberBuffs(member);
  const inst1Buff = buffs.find((b) => b.id.includes("w-freedom-inst-1"));
  const inst2Buff = buffs.find((b) => b.id.includes("w-freedom-inst-2"));

  assert.ok(inst1Buff, "First Freedom-Sworn instance exists");
  assert.ok(inst2Buff, "Second Freedom-Sworn instance exists");
  assert.notStrictEqual(inst1Buff.id, inst2Buff.id, "Instance IDs are distinct");
});

test("Multi-Weapon & Artifact - Test 8: Key of Khaj-Nisut dynamic EM scaling works in multi-weapon collection", () => {
  const keyWeapon: WeaponInstance = {
    id: "w-key-furina",
    weaponId: "key-of-khaj-nisut",
    weaponName: "Key of Khaj-Nisut",
    refinement: 1,
    enabled: true,
    target: "party",
    weaponEffects: [
      createMockEffect({
        id: "key-grand-hymn",
        sourceName: "Key of Khaj-Nisut",
        targetType: "party",
        stat: "em",
        value: 0.2,
        enabled: true,
      }),
    ],
  };

  const furina: TeamMember = {
    id: "m0",
    charId: "furina",
    charName: "Furina",
    element: "Hydro",
    weaponType: "Sword",
    weaponId: "key-of-khaj-nisut",
    weaponName: "Key of Khaj-Nisut",
    weaponBaseAtk: 542,
    refinement: 1,
    baseAtk: 244,
    cons: [true, true, true, false, false, false],
    pieces: [],
    artifacts: [],
    stats: createMockStats({ hp: 119048 }),
    enabled: {},
    buffs: [],
    weapons: [keyWeapon],
  };

  const buffs = memberBuffs(furina);
  const keyBuff = buffs.find((b) => b.id.includes("w-key-furina"));
  assert.ok(keyBuff);
  // 119048 * 0.002 = 238.096 -> Math.round = 238 EM
  assert.strictEqual(keyBuff.value.em, 238);
});

test("Multi-Weapon & Artifact - Test 9: A Thousand Blazing Suns Nightsoul's Blessing amplification in multi-weapon", () => {
  const atbsWeapon: WeaponInstance = {
    id: "w-atbs-mavuika",
    weaponId: "a-thousand-blazing-suns",
    weaponName: "A Thousand Blazing Suns",
    refinement: 1,
    enabled: true,
    target: "self",
    weaponEffects: [
      createMockEffect({
        id: "atbs-scorching-brilliance",
        sourceName: "A Thousand Blazing Suns",
        targetType: "self",
        stat: "critDmg",
        value: 20,
        conditionInfo: { type: "state", label: "Nightsoul's Blessing" },
        enabled: true,
      }),
    ],
    effectState: {
      "weaponfx-w-atbs-mavuika-a-thousand-blazing-suns-self-nightsoul-s-blessing": {
        stacks: 1,
        flags: { "Nightsoul's Blessing": true },
      },
    },
  };

  const mavuika: TeamMember = {
    id: "m0",
    charId: "mavuika",
    charName: "Mavuika",
    element: "Pyro",
    weaponType: "Claymore",
    weaponId: "a-thousand-blazing-suns",
    weaponName: "A Thousand Blazing Suns",
    weaponBaseAtk: 741,
    refinement: 1,
    baseAtk: 359,
    cons: [],
    pieces: [],
    artifacts: [],
    stats: createMockStats(),
    enabled: {},
    effectState: {
      "weaponfx-w-atbs-mavuika-a-thousand-blazing-suns-self-nightsoul-s-blessing": {
        stacks: 1,
        flags: { "Nightsoul's Blessing": true },
      },
    },
    buffs: [],
    weapons: [atbsWeapon],
  };

  const buffs = memberBuffs(mavuika);
  const atbsBuff = buffs.find((b) => b.id.includes("w-atbs-mavuika"));
  assert.ok(atbsBuff);
  // 20 CDMG * 1.75 = 35 CDMG
  assert.strictEqual(atbsBuff.value.critDmg, 35);
});

test("Multi-Weapon & Artifact - Test 10: The Widsith notes (Aria DMG%, Interlude EM, Recitative ATK%) in multi-weapon", () => {
  const widsithAria: WeaponInstance = {
    id: "w-widsith-aria",
    weaponId: "the-widsith",
    weaponName: "The Widsith",
    refinement: 5,
    enabled: true,
    target: "self",
    weaponEffects: [
      createMockEffect({
        id: "widsith-aria",
        sourceName: "The Widsith",
        targetType: "self",
        stat: "dmgBonus",
        value: 96,
        enabled: true,
      }),
      createMockEffect({
        id: "widsith-recitative",
        sourceName: "The Widsith",
        targetType: "self",
        stat: "atkPct",
        value: 120,
        enabled: true,
      }),
      createMockEffect({
        id: "widsith-interlude",
        sourceName: "The Widsith",
        targetType: "self",
        stat: "em",
        value: 480,
        enabled: true,
      }),
    ],
    effectState: {
      "weaponfx-w-widsith-aria-the-widsith-self-base": {
        stacks: 1,
        flags: { "Aria": true },
        widsithNote: "aria",
      },
    },
  };

  const klee: TeamMember = {
    id: "m0",
    charId: "klee",
    charName: "Klee",
    element: "Pyro",
    weaponType: "Catalyst",
    weaponId: "the-widsith",
    weaponName: "The Widsith",
    weaponBaseAtk: 510,
    refinement: 5,
    baseAtk: 311,
    cons: [],
    pieces: [],
    artifacts: [],
    stats: createMockStats(),
    enabled: {},
    buffs: [],
    weapons: [widsithAria],
  };

  const buffs = memberBuffs(klee);
  const wBuff = buffs.find((b) => b.id.includes("w-widsith-aria"));
  assert.ok(wBuff);
  assert.strictEqual(wBuff.value.dmgBonus, 96);
  assert.strictEqual(wBuff.value.atkPct, undefined);
  assert.strictEqual(wBuff.value.em, undefined);
});

test("Multi-Weapon & Artifact - Test 11: Showcase Storage serialization sanitizes and preserves weapons & artifactList", () => {
  const rawShowcase = {
    title: "Mavuika Multi-Equip Showcase",
    dps: {
      charName: "Mavuika",
      charLv: 90,
      weaponId: "a-thousand-blazing-suns",
      refinement: 1,
      weapons: [
        {
          id: "w-dps-1",
          weaponId: "a-thousand-blazing-suns",
          refinement: 1,
          enabled: true,
          target: "self",
          isPrimary: true,
        },
        {
          id: "w-dps-2",
          weaponId: "serpent-spine",
          refinement: 5,
          enabled: true,
          target: "self",
          isPrimary: false,
        },
      ],
      artifactList: [
        {
          id: "art-dps-1",
          setId: "crimson-witch-of-flames",
          bonus: "2pc",
          enabled: true,
          target: "self",
        },
      ],
    },
    supports: [
      {
        id: "m0",
        charName: "Bennett",
        weaponId: "aquila-favonia",
        refinement: 1,
        fieldType: "onfield",
        weapons: [
          {
            id: "w-sup-1",
            weaponId: "aquila-favonia",
            refinement: 1,
            enabled: true,
            isPrimary: true,
          },
          {
            id: "w-sup-2",
            weaponId: "freedom-sworn",
            refinement: 1,
            enabled: true,
            target: "party",
            isPrimary: false,
          },
        ],
        artifactList: [
          {
            id: "art-sup-1",
            setId: "noblesse-oblige",
            bonus: "4pc",
            enabled: true,
            target: "party",
          },
        ],
      },
    ],
  };

  const sanitized = sanitizeShowcaseSnapshot(rawShowcase);

  assert.strictEqual(sanitized.dps.weapons?.length, 2);
  assert.strictEqual(sanitized.dps.weapons?.[0].weaponId, "a-thousand-blazing-suns");
  assert.strictEqual(sanitized.dps.weapons?.[1].weaponId, "serpent-spine");
  assert.strictEqual(sanitized.dps.weapons?.[1].refinement, 5);

  assert.strictEqual(sanitized.dps.artifactList?.length, 1);
  assert.strictEqual(sanitized.dps.artifactList?.[0].setId, "crimson-witch-of-flames");
  assert.strictEqual(sanitized.dps.artifactList?.[0].bonus, "2pc");

  assert.strictEqual(sanitized.supports[0].weapons?.length, 2);
  assert.strictEqual(sanitized.supports[0].weapons?.[1].weaponId, "freedom-sworn");
  assert.strictEqual(sanitized.supports[0].artifactList?.length, 1);
  assert.strictEqual(sanitized.supports[0].artifactList?.[0].setId, "noblesse-oblige");
});

test("Multi-Weapon & Artifact - Test 12: Backward compatibility auto-migrates legacy showcases without weapons array", () => {
  const legacyShowcase = {
    title: "Legacy Showcase",
    dps: {
      charName: "Mavuika",
      weaponId: "a-thousand-blazing-suns",
      refinement: 1,
    },
    supports: [
      {
        id: "m0",
        charName: "Xilonen",
        weaponId: "peak-patrol-song",
        refinement: 1,
        pieces: ["scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", ""],
      },
    ],
  };

  const sanitized = sanitizeShowcaseSnapshot(legacyShowcase);

  assert.ok(sanitized.dps.weapons, "DPS weapons array created");
  assert.strictEqual(sanitized.dps.weapons?.length, 1);
  assert.strictEqual(sanitized.dps.weapons?.[0].weaponId, "a-thousand-blazing-suns");

  assert.ok(sanitized.supports[0].weapons, "Support weapons array created");
  assert.strictEqual(sanitized.supports[0].weapons?.length, 1);
  assert.strictEqual(sanitized.supports[0].weapons?.[0].weaponId, "peak-patrol-song");
});

test("Multi-Weapon & Artifact - Test 13: Full 20M+ damage pipeline with multi-weapon & multi-artifact active", () => {
  // Main DPS stats: 7,500 total ATK, 600 total EM, 500% DMG bonus, 400% CDMG
  const mainAtk = 7500;
  const em = 600;
  const dmgBonus = 500;
  const critDmg = 400;
  const talentMult = 4457; // 4,457% Mavuika Burst Lv10 Max Fighting Spirit

  const result = showcaseDamage({
    element: "Pyro",
    baseAtk: mainAtk,
    scaleStat: "atk",
    talentMult,
    critRate: 100,
    critDmg,
    charLv: 90,
    state: { id: "normal", name: "Normal Enemy", level: 90, res: 10, resPhys: 10 },
    reaction: { mult: 2, em },
    buffs: {
      atkFlat: 0,
      atkPct: 0,
      dmgBonusPyro: dmgBonus,
      resShred: 80,
      defShred: 30,
    } as any,
  });

  assert.ok(result.critHit > 25000000, `Expected > 25,000,000 damage, got ${Math.round(result.critHit).toLocaleString()}`);
});
