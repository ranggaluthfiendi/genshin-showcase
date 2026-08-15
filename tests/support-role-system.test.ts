import test from "node:test";
import assert from "node:assert";
import {
  getFieldType,
  getOnFieldSupportCount,
  canSetOnFieldSupport,
  setSupportFieldType,
  MAX_ONFIELD_SUPPORTS,
  type TeamMember,
  type FieldType,
} from "../lib/team";
import {
  saveShowcase,
  getSavedShowcases,
  importShowcaseFromJSON,
  exportShowcaseToJSON,
  type SavedShowcase,
} from "../lib/showcase-storage";

function createMockMember(
  id: string,
  charName: string,
  fieldType?: FieldType
): TeamMember {
  return {
    id,
    charId: charName.toLowerCase(),
    charName,
    element: "Pyro",
    weaponType: "Sword",
    weaponId: "weapon-1",
    weaponName: "Test Weapon",
    weaponBaseAtk: 510,
    weaponLevel: 90,
    weaponAscension: 6,
    refinement: 1,
    level: 90,
    ascension: 6,
    talentLevels: { na: 10, skill: 10, burst: 10 },
    baseAtk: 300,
    cons: [false, false, false, false, false, false],
    pieces: ["crimson_witch", "crimson_witch", "noblesse", "noblesse", ""],
    artifacts: [],
    stats: {
      atk: 1500,
      hp: 20000,
      def: 800,
      em: 150,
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
    },
    statRaws: { em: "150", hp: "20000" },
    enabled: { "buff-1": true },
    buffs: [],
    fieldType,
    collapsed: true,
  };
}

test("Support Role System - TEST 1: DPS = Mavuika + 3 On-field Supports (Bennett, Xilonen, Citlali) is Valid", () => {
  const dpsField = getFieldType("dps");
  assert.strictEqual(dpsField, "onfield");

  const members: TeamMember[] = [
    createMockMember("m1", "Bennett", "onfield"),
    createMockMember("m2", "Xilonen", "onfield"),
    createMockMember("m3", "Citlali", "onfield"),
  ];

  const onFieldSupportCount = getOnFieldSupportCount(members);
  assert.strictEqual(onFieldSupportCount, 3);
  assert.strictEqual(onFieldSupportCount <= MAX_ONFIELD_SUPPORTS, true);

  const totalOnFieldCharacters = 1 + onFieldSupportCount;
  assert.strictEqual(totalOnFieldCharacters, 4);
});

test("Support Role System - TEST 2: Attempting 4 On-field Supports exceeds MAX_ONFIELD_SUPPORTS (3)", () => {
  const members: TeamMember[] = [
    createMockMember("m1", "Bennett", "onfield"),
    createMockMember("m2", "Xilonen", "onfield"),
    createMockMember("m3", "Citlali", "onfield"),
    createMockMember("m4", "Sucrose", "offfield"),
  ];

  const canAddFourthOnField = canSetOnFieldSupport(members, 3);
  assert.strictEqual(canAddFourthOnField, false);

  const result = setSupportFieldType(members, 3, "onfield");
  assert.strictEqual(result.success, false);
  assert.match(result.error ?? "", /Maximum 3 On-field Supports/);
});

test("Support Role System - TEST 3: Move Sucrose from off-field to on-field when only 2 on-field supports -> Success", () => {
  const members: TeamMember[] = [
    createMockMember("m1", "Bennett", "onfield"),
    createMockMember("m2", "Xilonen", "offfield"),
    createMockMember("m3", "Citlali", "onfield"),
    createMockMember("m4", "Sucrose", "offfield"),
  ];

  assert.strictEqual(getOnFieldSupportCount(members), 2);
  assert.strictEqual(canSetOnFieldSupport(members, 3), true);

  const result = setSupportFieldType(members, 3, "onfield");
  assert.strictEqual(result.success, true);
  assert.strictEqual(getOnFieldSupportCount(result.members), 3);
  assert.strictEqual(result.members[3].fieldType, "onfield");
});

test("Support Role System - TEST 4: Move Sucrose from off-field to on-field when already 3 on-field supports -> Rejected", () => {
  const members: TeamMember[] = [
    createMockMember("m1", "Bennett", "onfield"),
    createMockMember("m2", "Xilonen", "onfield"),
    createMockMember("m3", "Citlali", "onfield"),
    createMockMember("m4", "Sucrose", "offfield"),
  ];

  assert.strictEqual(getOnFieldSupportCount(members), 3);
  const result = setSupportFieldType(members, 3, "onfield");
  assert.strictEqual(result.success, false);
  assert.strictEqual(members[3].fieldType, "offfield");
});

test("Support Role System - TEST 5: Move Support from on-field to off-field -> Success", () => {
  const members: TeamMember[] = [
    createMockMember("m1", "Bennett", "onfield"),
    createMockMember("m2", "Xilonen", "onfield"),
    createMockMember("m3", "Citlali", "onfield"),
  ];

  const result = setSupportFieldType(members, 0, "offfield");
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.members[0].fieldType, "offfield");
  assert.strictEqual(getOnFieldSupportCount(result.members), 2);
});

test("Support Role System - TEST 6: Changing fieldType must not modify artifact, weapon, stats, EM, buffs, or constellation", () => {
  const initialMember = createMockMember("m1", "Sucrose", "offfield");
  const members: TeamMember[] = [initialMember];

  const result = setSupportFieldType(members, 0, "onfield");
  assert.strictEqual(result.success, true);

  const updated = result.members[0];
  assert.strictEqual(updated.fieldType, "onfield");
  assert.deepStrictEqual(updated.pieces, initialMember.pieces);
  assert.strictEqual(updated.weaponId, initialMember.weaponId);
  assert.strictEqual(updated.weaponBaseAtk, initialMember.weaponBaseAtk);
  assert.strictEqual(updated.stats.em, 150);
  assert.strictEqual(updated.stats.hp, 20000);
  assert.deepStrictEqual(updated.statRaws, initialMember.statRaws);
  assert.deepStrictEqual(updated.cons, initialMember.cons);
  assert.strictEqual(updated.collapsed, true);
});

test("Support Role System - TEST 7: Save & Load preserves fieldType (Sucrose = onfield)", () => {
  const mockShowcase: any = {
    title: "Sucrose On-field Showcase",
    dps: {
      charName: "Mavuika",
      charLv: 95,
      weaponId: "a-thousand-blazing-suns",
      refinement: 1,
      cons: [false, false, false, false, false, false],
      talentLevels: { na: 10, skill: 10, burst: 10 },
      pieces: ["", "", "", "", ""],
      scaleStat: "atk",
      statRaws: { atk: "3359", em: "117" },
    },
    supports: [
      {
        id: "m0",
        charName: "Bennett",
        weaponId: "aquila-favonia",
        refinement: 1,
        cons: [true, false, false, false, false, true],
        level: 90,
        pieces: ["noblesse_oblige", "noblesse_oblige", "noblesse_oblige", "noblesse_oblige", ""],
        enabled: {},
        fieldType: "onfield",
      },
      {
        id: "m1",
        charName: "Sucrose",
        weaponId: "sacrificial-fragments",
        refinement: 5,
        cons: [true, false, false, false, false, true],
        level: 90,
        pieces: ["viridescent_venerer", "viridescent_venerer", "viridescent_venerer", "viridescent_venerer", ""],
        enabled: {},
        fieldType: "onfield",
      },
    ],
    optionalSupports: [
      {
        id: "m2",
        charName: "Furina",
        weaponId: "key-of-khaj-nisut",
        refinement: 1,
        cons: [true, true, true, false, false, false],
        level: 90,
        pieces: ["golden_troupe", "golden_troupe", "golden_troupe", "golden_troupe", ""],
        enabled: {},
        fieldType: "offfield",
      },
    ],
  };

  const jsonStr = exportShowcaseToJSON(mockShowcase as SavedShowcase);
  const imported = importShowcaseFromJSON(jsonStr);

  assert.strictEqual(imported.success, true);
  assert.ok(imported.showcase);
  assert.strictEqual(imported.showcase.supports[0].fieldType, "onfield");
  assert.strictEqual(imported.showcase.supports[1].fieldType, "onfield");
  assert.strictEqual(imported.showcase.supports[2].fieldType, "offfield");
});

test("Support Role System - TEST 8: Old savedata without fieldType migrates Support 1-3 -> onfield and Support 4+ -> offfield", () => {
  const legacyShowcase: any = {
    title: "Legacy 4-Support Showcase",
    dps: {
      charName: "Mavuika",
      charLv: 90,
      weaponId: "claymore-1",
      refinement: 1,
      cons: [false, false, false, false, false, false],
      talentLevels: { na: 10, skill: 10, burst: 10 },
      pieces: ["", "", "", "", ""],
      scaleStat: "atk",
      statRaws: {},
    },
    supports: [
      { id: "s0", charName: "Bennett", weaponId: "w1", refinement: 1, cons: [], level: 90, pieces: [], enabled: {} },
      { id: "s1", charName: "Xilonen", weaponId: "w2", refinement: 1, cons: [], level: 90, pieces: [], enabled: {} },
      { id: "s2", charName: "Citlali", weaponId: "w3", refinement: 1, cons: [], level: 90, pieces: [], enabled: {} },
      { id: "s3", charName: "Furina", weaponId: "w4", refinement: 1, cons: [], level: 90, pieces: [], enabled: {} },
      { id: "s4", charName: "Sucrose", weaponId: "w5", refinement: 1, cons: [], level: 90, pieces: [], enabled: {} },
    ],
  };

  const jsonStr = JSON.stringify(legacyShowcase);
  const imported = importShowcaseFromJSON(jsonStr);

  assert.strictEqual(imported.success, true);
  assert.ok(imported.showcase);
  assert.strictEqual(imported.showcase.supports[0].fieldType, "onfield");
  assert.strictEqual(imported.showcase.supports[1].fieldType, "onfield");
  assert.strictEqual(imported.showcase.supports[2].fieldType, "onfield");
  assert.strictEqual(imported.showcase.supports[3].fieldType, "offfield");
  assert.strictEqual(imported.showcase.supports[4].fieldType, "offfield");
});

test("Support Role System - TEST 9: DPS is always role = dps, fieldType = onfield", () => {
  const dpsField = getFieldType("dps");
  assert.strictEqual(dpsField, "onfield");

  const supportField1 = getFieldType("support", 0);
  assert.strictEqual(supportField1, "onfield");

  const explicitSupport = getFieldType("support", 0, "offfield");
  assert.strictEqual(explicitSupport, "offfield");
});

test("Support Role System - TEST 10: Maximum active field is strictly 1 DPS + 3 On-field Support = 4 total", () => {
  const maxOnFieldSupports = MAX_ONFIELD_SUPPORTS;
  const dpsCount = 1;
  const maxActiveFieldParty = dpsCount + maxOnFieldSupports;

  assert.strictEqual(maxOnFieldSupports, 3);
  assert.strictEqual(maxActiveFieldParty, 4);

  const team: TeamMember[] = [
    createMockMember("m1", "Support1", "onfield"),
    createMockMember("m2", "Support2", "onfield"),
    createMockMember("m3", "Support3", "onfield"),
    createMockMember("m4", "Support4", "offfield"),
    createMockMember("m5", "Support5", "offfield"),
    createMockMember("m6", "Support6", "offfield"),
  ];

  assert.strictEqual(getOnFieldSupportCount(team), 3);
  assert.strictEqual(dpsCount + getOnFieldSupportCount(team), 4);
});
