import test from "node:test";
import assert from "node:assert/strict";
import {
  showcaseDamage,
  type ShowcaseInput,
} from "../lib/damage";
import {
  resolveCharacterStats,
} from "../lib/stat-engine";

test("Bug Fix 1: No Character Selected -> Damage is not calculable, No DamageEvent", () => {
  // Input representing the unselected/empty state
  const emptyInput: ShowcaseInput = {
    baseAtk: 0,
    scaleStat: "atk",
    talentMult: 0,
    critRate: 5,
    critDmg: 50,
    charLv: 90,
    state: { id: "boss", name: "Boss", res: 10, resPhys: 10, level: 100 },
    stacks: 0,
    stackPer: 0,
    activeBuffIds: [],
    dmgType: "elemental",
    sources: [],
  };

  const result = showcaseDamage(emptyInput);

  assert.equal(result.isCalculable, false);
  assert.equal(result.damageEvent, undefined, "DamageEvent must NOT be created when no character is selected");
  assert.equal(result.diagnosticReason, "No Main DPS character selected.");
  assert.equal(result.critHit, 0);
  assert.equal(result.nonCrit, 0);
  assert.equal(result.expected, 0);
  assert.equal(result.perSource.length, 0);
});

test("Bug Fix 2: Weapon Selection Reactivity (Single Source of Truth for Character Stats and Final Stats)", () => {
  // Step 1: Select Mavuika with 1-star default Waster Greatsword (Lv1, Base ATK 23)
  const mavDefault = resolveCharacterStats({
    charId: "mavuika",
    charName: "Mavuika",
    weaponType: "Claymore",
    vision: "Pyro",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "waster-greatsword",
      weaponName: "Waster Greatsword",
      weaponType: "Claymore",
      rarity: 1,
      level: 1,
      baseAtk: 23,
      secondaryStat: "",
      secondaryValue: 0,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
    modifiers: { additionalStats: {}, buffs: [], debuffs: [], food: {} },
  });

  // Verification 1: Base ATK = 358.77 + 23 = 381.77, Total ATK = 382
  assert.equal(mavDefault.charBaseAtk, 358.77);
  assert.equal(mavDefault.weaponBaseAtk, 23);
  assert.equal(mavDefault.totalBaseAtk, 381.77);
  assert.equal(mavDefault.resolvedStats.atk, 382);
  assert.equal(mavDefault.beforeBuffs.atk, 382);
  assert.equal(mavDefault.afterBuffs.atk, 382);

  // Step 2: Change weapon to Wolf's Gravestone (Lv90, Base ATK 608, Secondary 49.6% ATK)
  const mavWolf = resolveCharacterStats({
    charId: "mavuika",
    charName: "Mavuika",
    weaponType: "Claymore",
    vision: "Pyro",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "wolfs-gravestone",
      weaponName: "Wolf's Gravestone",
      weaponType: "Claymore",
      rarity: 5,
      level: 90,
      baseAtk: 608,
      secondaryStat: "atkPct",
      secondaryValue: 49.6,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
    modifiers: { additionalStats: {}, buffs: [], debuffs: [], food: {} },
  });

  // Verification 2: Base ATK = 358.77 + 608 = 966.77
  // ATK = 966.77 * (1 + 0.496) = 1446.28 -> 1446
  assert.equal(mavWolf.charBaseAtk, 358.77);
  assert.equal(mavWolf.weaponBaseAtk, 608);
  assert.equal(mavWolf.totalBaseAtk, 966.77);
  assert.equal(mavWolf.resolvedStats.atk, 1446);
  assert.equal(mavWolf.beforeBuffs.atk, 1446);
  assert.equal(mavWolf.afterBuffs.atk, 1446);

  // Step 3: Change weapon back to Waster Greatsword
  const mavBack = resolveCharacterStats({
    charId: "mavuika",
    charName: "Mavuika",
    weaponType: "Claymore",
    vision: "Pyro",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "waster-greatsword",
      weaponName: "Waster Greatsword",
      weaponType: "Claymore",
      rarity: 1,
      level: 1,
      baseAtk: 23,
      secondaryStat: "",
      secondaryValue: 0,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
    modifiers: { additionalStats: {}, buffs: [], debuffs: [], food: {} },
  });

  // Verification 3: Returns precisely to 382
  assert.equal(mavBack.totalBaseAtk, 381.77);
  assert.equal(mavBack.resolvedStats.atk, 382);
  assert.equal(mavBack.afterBuffs.atk, 382);
});

test("Audit & Fix: User-Defined Modifiers layer and stat provenance", () => {
  // Test user-defined modifier addition on top of resolved stats
  const mavWithUserMod = resolveCharacterStats({
    charId: "mavuika",
    charName: "Mavuika",
    weaponType: "Claymore",
    vision: "Pyro",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "waster-greatsword",
      weaponName: "Waster Greatsword",
      weaponType: "Claymore",
      rarity: 1,
      level: 1,
      baseAtk: 23,
      secondaryStat: "",
      secondaryValue: 0,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
    modifiers: {
      additionalStats: { atk: 100, dmgBonus: 15 },
      buffs: [],
      debuffs: [],
      food: {},
    },
  });

  // Base stats remain completely unpolluted
  assert.equal(mavWithUserMod.charBaseHp, 12552);
  assert.equal(mavWithUserMod.charBaseAtk, 358.77);
  assert.equal(mavWithUserMod.weaponBaseAtk, 23);
  assert.equal(mavWithUserMod.totalBaseAtk, 381.77);
  assert.equal(mavWithUserMod.charBaseDef, 791.61);

  // Before user buffs / modifiers = 382 ATK
  assert.equal(mavWithUserMod.beforeBuffs.atk, 382);

  // After user modifiers (+100 ATK, +15% DMG Bonus) = 482 ATK, 15% DMG bonus
  assert.equal(mavWithUserMod.afterBuffs.atk, 482);
  assert.equal(mavWithUserMod.resolvedStats.atk, 482);
  assert.equal(mavWithUserMod.resolvedStats.dmgBonus, 15);
  assert.equal(mavWithUserMod.diff.atk, 100);

  // Provenance verification: custom modifier source is explicitly tagged
  const atkSources = mavWithUserMod.statBreakdowns.atk.sources;
  assert.ok(atkSources.some((s) => s.type === "custom" && s.value === 100));
  assert.ok(atkSources.some((s) => s.type === "character-base" && s.value === 358.77));
  assert.ok(atkSources.some((s) => s.type === "weapon-base" && s.value === 23));
});

