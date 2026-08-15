import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_CHARACTER_LEVEL,
  getMaxLevelForAscension,
  getValidAscension,
  getMasterlessStellaFortunaCost,
  interpolateCharacterBaseStats,
  CHARACTER_BASE_DATABASE,
} from "../lib/stat-engine";
import { defMultiplier, showcaseDamage } from "../lib/damage";
import { importShowcaseFromJSON } from "../lib/showcase-storage";

test("Level 100 System - Test A: Single source of truth defines MAX_CHARACTER_LEVEL as 100", () => {
  assert.strictEqual(MAX_CHARACTER_LEVEL, 100);
});

test("Level 100 System - Test B: getMaxLevelForAscension supports Phase 6 dynamic caps for Lv90, 95, and 100", () => {
  assert.strictEqual(getMaxLevelForAscension(0), 20);
  assert.strictEqual(getMaxLevelForAscension(1), 40);
  assert.strictEqual(getMaxLevelForAscension(2), 50);
  assert.strictEqual(getMaxLevelForAscension(3), 60);
  assert.strictEqual(getMaxLevelForAscension(4), 70);
  assert.strictEqual(getMaxLevelForAscension(5), 80);
  assert.strictEqual(getMaxLevelForAscension(6, 90), 90);
  assert.strictEqual(getMaxLevelForAscension(6, 95), 95);
  assert.strictEqual(getMaxLevelForAscension(6, 100), 100);
});

test("Level 100 System - Test C: getMasterlessStellaFortunaCost accurately computes MSF requirements", () => {
  // 90 -> 95: 1 MSF
  const cost95 = getMasterlessStellaFortunaCost(90, 95);
  assert.strictEqual(cost95.requiredFortuna, 1);

  // 95 -> 100: 2 MSF
  const cost100 = getMasterlessStellaFortunaCost(95, 100);
  assert.strictEqual(cost100.requiredFortuna, 2);

  // 90 -> 100: 3 MSF total
  const costFull = getMasterlessStellaFortunaCost(90, 100);
  assert.strictEqual(costFull.requiredFortuna, 3);

  // 1 -> 90: normal leveling, 0 MSF
  const costNormal = getMasterlessStellaFortunaCost(1, 90);
  assert.strictEqual(costNormal.requiredFortuna, 0);
});

test("Level 100 System - Test D: getValidAscension clamps level within [1, 100]", () => {
  assert.strictEqual(getValidAscension(100), 6);
  assert.strictEqual(getValidAscension(95), 6);
  assert.strictEqual(getValidAscension(90), 6);
  assert.strictEqual(getValidAscension(1), 0);
});

test("Level 100 System - Test E: interpolateCharacterBaseStats smoothly scales base stats to Lv95 and Lv100", () => {
  const furina = CHARACTER_BASE_DATABASE["furina"] ?? {
    id: "furina",
    name: "Furina",
    weaponType: "Sword",
    vision: "Hydro",
    rarity: 5,
    baseHpLv1: 1192,
    baseHpLv90: 15307,
    baseAtkLv1: 18.9,
    baseAtkLv90: 244.44,
    baseDefLv1: 54.4,
    baseDefLv90: 696.00,
    ascensionStatName: "critRate",
    ascensionStatValueMax: 19.2,
  };

  const statsLv90 = interpolateCharacterBaseStats(furina, 90, 6);
  const statsLv95 = interpolateCharacterBaseStats(furina, 95, 6);
  const statsLv100 = interpolateCharacterBaseStats(furina, 100, 6);

  assert.ok(statsLv95.baseHp > statsLv90.baseHp, "Lv95 HP must exceed Lv90 HP");
  assert.ok(statsLv100.baseHp > statsLv95.baseHp, "Lv100 HP must exceed Lv95 HP");
  assert.ok(statsLv95.baseAtk > statsLv90.baseAtk, "Lv95 ATK must exceed Lv90 ATK");
  assert.ok(statsLv100.baseAtk > statsLv95.baseAtk, "Lv100 ATK must exceed Lv95 ATK");
});

test("Level 100 System - Test F: defMultiplier calculates DEF reduction correctly for Lv 100 vs Lv 100", () => {
  const defMultLv90 = defMultiplier(90, 100, 0);
  const defMultLv95 = defMultiplier(95, 100, 0);
  const defMultLv100 = defMultiplier(100, 100, 0);

  // Lv 100 vs Lv 100 with 0% shred: (100 + 100) / ((100 + 100) + (100 + 100)) = 200 / 400 = 0.500
  assert.strictEqual(Number(defMultLv100.toFixed(4)), 0.5000);

  // Lv 90 vs Lv 100: 190 / 390 = 0.487179...
  assert.strictEqual(Number(defMultLv90.toFixed(4)), 0.4872);

  // Level progression increases damage multiplier against high-level enemies
  assert.ok(defMultLv100 > defMultLv95, "Lv100 defMult must exceed Lv95");
  assert.ok(defMultLv95 > defMultLv90, "Lv95 defMult must exceed Lv90");
});

test("Level 100 System - Test G: showcaseDamage accurately computes damage with Lv 100 character", () => {
  const res = showcaseDamage({
    element: "Hydro",
    charLv: 100,
    baseAtk: 900,
    critRate: 60,
    critDmg: 150,
    talentMult: 250,
    enemyLv: 100,
    scaleStat: "atk",
    activeBuffIds: [],
  });

  assert.strictEqual(Number(res.defMult.toFixed(2)), 0.50);
  assert.ok(res.nonCrit > 0, "Non-crit damage must be positive");
  assert.ok(res.expected > 0, "Expected damage must be positive");
});

test("Persistent UI State - Test H: importShowcaseFromJSON preserves support collapsed state and uiState across serialization", () => {
  const rawJson = {
    title: "Neuvillette Nuke",
    dps: {
      charName: "Neuvillette",
      charLv: 100,
      weaponId: "tome-of-the-eternal-flow",
      refinement: 1,
    },
    supports: [
      {
        id: "m0",
        charName: "Furina",
        level: 100,
        weaponId: "key-of-khaj-nisut",
        refinement: 1,
        collapsed: true, // Support 1 is Done/collapsed
      },
      {
        id: "m1",
        charName: "Kazuha",
        level: 95,
        weaponId: "freedom-sworn",
        refinement: 1,
        collapsed: false, // Support 2 is in Edit mode
      },
    ],
    uiState: {
      sections: {
        transferred: true,
        food: false,
      },
    },
  };

  const { success, showcase } = importShowcaseFromJSON(JSON.stringify(rawJson));
  assert.strictEqual(success, true);
  assert.ok(showcase !== undefined);

  assert.strictEqual(showcase?.dps.charLv, 100);
  assert.strictEqual(showcase?.supports[0].level, 100);
  assert.strictEqual(showcase?.supports[0].collapsed, true);
  assert.strictEqual(showcase?.supports[1].level, 95);
  assert.strictEqual(showcase?.supports[1].collapsed, false);
  assert.strictEqual(showcase?.uiState?.sections?.transferred, true);
  assert.strictEqual(showcase?.uiState?.sections?.food, false);
});

test("Persistent UI State - Test I: Backward compatibility: legacy saves without uiState or collapsed default safely", () => {
  const legacyJson = {
    title: "Hu Tao Legacy",
    dps: {
      charName: "Hu Tao",
      charLv: 90,
      weaponId: "staff-of-homa",
    },
    supports: [
      {
        id: "m0",
        charName: "Xingqiu",
        level: 90,
        weaponId: "sacrificial-sword",
      },
    ],
  };

  const { success, showcase } = importShowcaseFromJSON(JSON.stringify(legacyJson));
  assert.strictEqual(success, true);
  assert.strictEqual(showcase?.dps.charLv, 90);
  assert.strictEqual(showcase?.supports[0].level, 90);
  assert.strictEqual(showcase?.supports[0].collapsed, undefined);
  assert.strictEqual(showcase?.uiState, undefined);
});
