import { test } from "node:test";
import assert from "node:assert/strict";
import {
  interpolateCharacterBaseStats,
  calculateWeaponBaseAtk,
  calculateWeaponSecondaryStat,
  getValidAscension,
  getMaxLevelForAscension,
  getBaseTalentLevelCap,
  clampBaseTalentLevel,
  resolveCharacterStats,
} from "../lib/stat-engine";
import { memberBaseAtk, BENNETT_BURST_SCALING, type TeamMember } from "../lib/team";
import { exportShowcaseToJSON, importShowcaseFromJSON, type SavedShowcase } from "../lib/showcase-storage";

test("Universal Progression: Character Base Stats scale correctly with Level & Ascension", () => {
  // Character mock: Mavuika Base Stats (Lv 1: 1067 HP, 27 ATK, 61 DEF; Lv 90: 13816 HP, 359 ATK, 792 DEF, Max Asc: 38.4% CDMG)
  const baseData = {
    id: "mavuika",
    name: "Mavuika",
    rarity: 5,
    weaponType: "Claymore",
    vision: "Pyro",
    baseHpLv1: 1067,
    baseHpLv90: 13816,
    baseAtkLv1: 27,
    baseAtkLv90: 359,
    baseDefLv1: 61,
    baseDefLv90: 792,
    ascensionStatName: "critDmg",
    ascensionStatValueMax: 38.4,
  };

  // Lv 1 Ascension 0
  const lv1 = interpolateCharacterBaseStats(baseData, 1, 0);
  assert.equal(lv1.baseHp, 1067);
  assert.equal(lv1.baseAtk, 27);
  assert.equal(lv1.baseDef, 61);
  assert.equal(lv1.ascensionBonusStat.value, 0);

  // Lv 90 Ascension 6
  const lv90 = interpolateCharacterBaseStats(baseData, 90, 6);
  assert.equal(lv90.baseHp, 13816);
  assert.equal(lv90.baseAtk, 359);
  assert.equal(lv90.baseDef, 792);
  assert.equal(lv90.ascensionBonusStat.value, 38.4);

  // Breakpoint test: Lv 80 Ascension 5 vs Lv 80 Ascension 6
  const lv80A5 = interpolateCharacterBaseStats(baseData, 80, 5);
  const lv80A6 = interpolateCharacterBaseStats(baseData, 80, 6);
  assert.ok(lv80A6.baseHp > lv80A5.baseHp, "Lv 80 A6 base HP must exceed Lv 80 A5");
  assert.ok(lv80A6.baseAtk > lv80A5.baseAtk, "Lv 80 A6 base ATK must exceed Lv 80 A5");
  assert.ok(lv80A6.baseDef > lv80A5.baseDef, "Lv 80 A6 base DEF must exceed Lv 80 A5");
});

test("Universal Progression: Ascension Phase scales ascension substats authentically", () => {
  const baseCitlali = {
    id: "citlali",
    name: "Citlali",
    rarity: 5,
    weaponType: "Catalyst",
    vision: "Cryo",
    baseHpLv1: 1000,
    baseHpLv90: 12000,
    baseAtkLv1: 20,
    baseAtkLv90: 250,
    baseDefLv1: 50,
    baseDefLv90: 600,
    ascensionStatName: "em",
    ascensionStatValueMax: 115.2,
  };

  // Phase 0: 0 EM
  assert.equal(interpolateCharacterBaseStats(baseCitlali, 20, 0).ascensionBonusStat.value, 0);
  // Phase 2 (Lv 50): 25% EM = 28.8
  assert.equal(interpolateCharacterBaseStats(baseCitlali, 50, 2).ascensionBonusStat.value, 28.8);
  // Phase 4 (Lv 70): 75% EM = 86.4
  assert.equal(interpolateCharacterBaseStats(baseCitlali, 70, 4).ascensionBonusStat.value, 86.4);
  // Phase 6 (Lv 90): 100% EM = 115.2
  assert.equal(interpolateCharacterBaseStats(baseCitlali, 90, 6).ascensionBonusStat.value, 115.2);
});

test("Universal Progression: Weapon Base ATK & Secondary Stat scaling", () => {
  // 5★ Weapon: Aquila Favonia (Base ATK 674 at Lv 90)
  const aq90 = calculateWeaponBaseAtk("Sword", 5, 90, 674, 6);
  assert.equal(aq90, 674);

  // 5★ Weapon at Lv 80: A5 vs A6 breakpoint distinction
  const aq80A5 = calculateWeaponBaseAtk("Sword", 5, 80, 674, 5);
  const aq80A6 = calculateWeaponBaseAtk("Sword", 5, 80, 674, 6);
  assert.ok(aq80A6 > aq80A5, "Weapon Lv 80 A6 base ATK must exceed Lv 80 A5");
  assert.equal(aq80A6 - aq80A5, 31); // 5★ weapon A6 bump

  // Secondary Stat scaling: 66.2% CDMG weapon
  const cd90 = calculateWeaponSecondaryStat("critDmg", 66.2, 90, 6);
  const cd1 = calculateWeaponSecondaryStat("critDmg", 66.2, 1, 0);
  assert.equal(cd90, 66.2);
  assert.ok(cd1 < cd90);
  assert.equal(cd1, 16.6); // 25% of 66.2 = ~16.55 rounded to 16.6
});

test("Universal Progression: Bennett Base ATK Scaling across Weapon & Level variations", () => {
  // Bennett Lv 90 (Base ATK 191) + Aquila Favonia Lv 90 (Base ATK 674)
  const bennettAquila90: TeamMember = {
    id: "m_bennett",
    charId: "bennett",
    charName: "Bennett",
    element: "Pyro",
    weaponType: "Sword",
    weaponId: "aquila-favonia",
    weaponName: "Aquila Favonia",
    weaponBaseAtk: 674,
    weaponLevel: 90,
    weaponAscension: 6,
    refinement: 1,
    level: 90,
    ascension: 6,
    baseAtk: 191,
    cons: [true, false, false, false, true, false], // C1 & C5
    talentLevels: { na: 1, skill: 1, burst: 10 },
    pieces: ["", "", "", "", ""],
    artifacts: [],
    stats: {
      atk: 0, hp: 0, em: 0, def: 0, er: 100, critRate: 5, critDmg: 50,
      dmgBonus: 0, dmgBonusPhys: 0,
      atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
      dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
      dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
      dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0,
      dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0,
      resShred: 0, resShredPhys: 0, defShred: 0,
      shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
    },
    enabled: {},
    buffs: [],
  };

  const totalBaseAtk = memberBaseAtk(bennettAquila90);
  assert.equal(totalBaseAtk, 191 + 674); // 865

  // Bennett Lv 13 Burst ratio: 1.19 + C1 bonus (+0.20) = 1.39
  const ratio = (BENNETT_BURST_SCALING[13] ?? 1.19) + 0.20;
  const flatBuff = totalBaseAtk * ratio;
  assert.equal(Math.round(flatBuff), Math.round(865 * 1.39)); // 1202
});

test("Universal Progression: Full Showcase Persistence with Progression Properties", () => {
  const showcase: SavedShowcase = {
    id: "sc_progression_test",
    title: "Universal Progression Test",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    schemaVersion: 1,
    dps: {
      charName: "Mavuika",
      charLv: 80,
      ascension: 5,
      weaponId: "a-thousand-blazing-suns",
      weaponLevel: 80,
      weaponAscension: 5,
      refinement: 2,
      cons: [true, true, false, false, false, false],
      talentLevels: { na: 8, skill: 8, burst: 8 },
      pieces: ["cinder-city", "cinder-city", "cinder-city", "cinder-city", ""],
      scaleStat: "atk",
      statRaws: { atk: "2200", critRate: "75", critDmg: "180" },
    },
    supports: [
      {
        id: "m0",
        charName: "Citlali",
        weaponId: "starcallers-watch",
        weaponLevel: 90,
        weaponAscension: 6,
        refinement: 1,
        cons: [true, true, false, false, false, false],
        level: 90,
        ascension: 6,
        talentLevels: { na: 1, skill: 10, burst: 10 },
        pieces: ["cinder-city", "cinder-city", "cinder-city", "cinder-city", ""],
        enabled: {},
      },
    ],
    enemy: {
      id: "ichcahuipilli",
      name: "Ichcahuipilli's Aegis",
      level: 90,
      hp: 5000000,
      resMap: {},
      coopPlayerCount: 1,
    },
    reaction: {
      aura: "cryo",
      triggerElement: "pyro",
      selectedReactionId: "melt-forward",
      enabled: true,
    },
  };

  const jsonStr = exportShowcaseToJSON(showcase);
  const imported = importShowcaseFromJSON(jsonStr);

  assert.equal(imported.success, true);
  assert.ok(imported.showcase);
  assert.equal(imported.showcase.dps.charLv, 80);
  assert.equal(imported.showcase.dps.ascension, 5);
  assert.equal(imported.showcase.dps.weaponLevel, 80);
  assert.equal(imported.showcase.dps.weaponAscension, 5);
  assert.equal(imported.showcase.dps.refinement, 2);

  assert.equal(imported.showcase.supports[0].level, 90);
  assert.equal(imported.showcase.supports[0].ascension, 6);
  assert.equal(imported.showcase.supports[0].weaponLevel, 90);
  assert.equal(imported.showcase.supports[0].weaponAscension, 6);
  assert.equal(imported.showcase.supports[0].refinement, 1);
});
