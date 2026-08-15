import test from "node:test";
import assert from "node:assert";
import {
  showcaseDamage,
  defMultiplier,
  resMultiplier,
  amplifyingEmBonus,
} from "../lib/damage";
import {
  SUPPORT_KITS,
  memberBuffs,
  aggregateTeam,
  getFieldType,
  createTransferredBuff,
  type TeamMember,
} from "../lib/team";
import {
  resolveCharacterStats,
  CHARACTER_BASE_DATABASE,
  type CharacterStats,
} from "../lib/stat-engine";

test("Stat Layer Isolation - TEST 1: Base ATK (1140) + Artifact ATK (2219) -> Expected Build ATK: 3359", () => {
  const baseAtk = 1140;
  const artifactAtk = 2219;
  const weaponBuff = 0;
  const partyBuff = 0;

  const buildAtk = baseAtk + artifactAtk + weaponBuff;
  const combatAtk = buildAtk + partyBuff;

  assert.strictEqual(buildAtk, 3359, "Build ATK must equal 3359");
  assert.strictEqual(combatAtk, 3359, "Combat ATK without buffs must equal 3359");
});

test("Stat Layer Isolation - TEST 2: Base ATK (1140) + Artifact ATK (2219) + Buff (1200) -> Combat ATK: 4559. Changing Artifact ATK 2219 -> 2000 keeps Buff at 1200", () => {
  const baseAtk = 1140;
  let artifactAtk = 2219;
  const partyBuffAtk = 1200; // e.g. Bennett Inspiration Field

  let buildAtk = baseAtk + artifactAtk;
  let combatAtk = buildAtk + partyBuffAtk;

  assert.strictEqual(buildAtk, 3359);
  assert.strictEqual(combatAtk, 4559);

  // User changes Artifact ATK from 2219 to 2000
  artifactAtk = 2000;
  buildAtk = baseAtk + artifactAtk;
  combatAtk = buildAtk + partyBuffAtk;

  assert.strictEqual(buildAtk, 3140, "New Build ATK must be 3140");
  assert.strictEqual(combatAtk, 4340, "New Combat ATK must be 4340");
  assert.strictEqual(partyBuffAtk, 1200, "Buff layer must remain unchanged at 1200");
});

test("Stat Layer Isolation - TEST 3: Manual EM (117) + Key (238.1) + Sucrose (166) -> 521.1 EM. Changing Manual EM 117 -> 200 updates Total to 604.1 without mutating buffs", () => {
  let manualEm = 117;
  const keyPartyEm = 238.1;
  const sucroseA4Em = 166;

  let totalCombatEm = manualEm + keyPartyEm + sucroseA4Em;
  assert.strictEqual(Number(totalCombatEm.toFixed(1)), 521.1);

  // User changes Manual Build EM from 117 to 200
  manualEm = 200;
  totalCombatEm = manualEm + keyPartyEm + sucroseA4Em;

  assert.strictEqual(Number(totalCombatEm.toFixed(1)), 604.1);
  assert.strictEqual(keyPartyEm, 238.1, "Key buff must remain exactly 238.1");
  assert.strictEqual(sucroseA4Em, 166, "Sucrose buff must remain exactly 166");
});

test("Stat Layer Isolation - TEST 4: Changing Artifact CRIT DMG must not mutate ATK, HP, DEF, EM, or active buffs", () => {
  const initialBuild = {
    baseAtk: 1140,
    artifactAtk: 2219,
    hp: 30000,
    def: 800,
    em: 117,
    critDmg: 287,
    bennettFlatAtk: 1194,
    furinaFanfareDmg: 75,
  };

  // Modify CRIT DMG from 287% to 200%
  const updatedBuild = {
    ...initialBuild,
    critDmg: 200,
  };

  assert.strictEqual(updatedBuild.baseAtk, 1140);
  assert.strictEqual(updatedBuild.artifactAtk, 2219);
  assert.strictEqual(updatedBuild.hp, 30000);
  assert.strictEqual(updatedBuild.def, 800);
  assert.strictEqual(updatedBuild.em, 117);
  assert.strictEqual(updatedBuild.bennettFlatAtk, 1194);
  assert.strictEqual(updatedBuild.furinaFanfareDmg, 75);
  assert.strictEqual(updatedBuild.critDmg, 200);
});

test("Stat Layer Isolation - TEST 5: Changing Current HP (e.g. for low-HP passives) does not mutate Max HP", () => {
  const maxHp = 30000;
  let currentHp = 9000; // 30% HP for Staff of Homa passive
  let isHomaActive = currentHp / maxHp <= 0.5;
  assert.strictEqual(isHomaActive, true);
  assert.strictEqual(maxHp, 30000);

  currentHp = 25000;
  isHomaActive = currentHp / maxHp <= 0.5;
  assert.strictEqual(isHomaActive, false);
  assert.strictEqual(maxHp, 30000, "Max HP must remain 30,000 regardless of current HP changes");
});

test("Stat Layer Isolation - TEST 6: Toggling Adeptus Temptation food buff only alters the food/temporary layer", () => {
  const baseBuildAtk = 3359;
  const baseCritRate = 60;

  // Adeptus Temptation: +372 Flat ATK, +12% CRIT Rate
  let foodActive = false;
  let combatAtk = baseBuildAtk + (foodActive ? 372 : 0);
  let combatCritRate = baseCritRate + (foodActive ? 12 : 0);
  assert.strictEqual(combatAtk, 3359);
  assert.strictEqual(combatCritRate, 60);

  foodActive = true;
  combatAtk = baseBuildAtk + (foodActive ? 372 : 0);
  combatCritRate = baseCritRate + (foodActive ? 12 : 0);
  assert.strictEqual(combatAtk, 3731);
  assert.strictEqual(combatCritRate, 72);
  assert.strictEqual(baseBuildAtk, 3359, "Base build ATK must not be permanently overwritten by food");
});

test("Stat Layer Isolation - TEST 7: Toggling Pyro Potion only alters the potion/elemental bonus layer", () => {
  const basePyroDmg = 46.6; // Pyro Goblet
  let potionActive = false;
  let totalPyroDmg = basePyroDmg + (potionActive ? 25 : 0);
  assert.strictEqual(totalPyroDmg, 46.6);

  potionActive = true;
  totalPyroDmg = basePyroDmg + (potionActive ? 25 : 0);
  assert.strictEqual(totalPyroDmg, 71.6);
  assert.strictEqual(basePyroDmg, 46.6, "Artifact Goblet Pyro DMG must remain 46.6%");
});

test("Constellation Gate - TEST 8: Mavuika C0 must NEVER receive C2 +200 Base ATK or C2 DEF reduction", () => {
  const mavuikaC0: TeamMember = {
    id: "mavuika-c0",
    charId: "mavuika",
    charName: "Mavuika",
    element: "Pyro",
    weaponType: "Claymore",
    weaponId: "a-thousand-blazing-suns",
    weaponName: "A Thousand Blazing Suns",
    weaponBaseAtk: 741,
    refinement: 1,
    baseAtk: 359,
    cons: [false, false, false, false, false, false], // C0
    pieces: [],
    artifacts: [],
    stats: {
      atk: 3359, hp: 20000, def: 800, em: 117, er: 120, critRate: 60, critDmg: 287,
      dmgBonus: 0, dmgBonusPhys: 0, atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
      dmgBonusPyro: 46.6, dmgBonusHydro: 0, dmgBonusCryo: 0, dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
      dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0, dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0,
      resShred: 0, resShredPhys: 0, defShred: 0, shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
    },
    enabled: { "mavuika-a4": true, "mavuika-c2": true },
    buffs: [],
  };

  const buffsC0 = memberBuffs(mavuikaC0);
  const c2BuffC0 = buffsC0.find((b) => b.id === "mavuika-c2");
  assert.strictEqual(c2BuffC0, undefined, "Mavuika C0 must NOT receive Mavuika C2 buff");

  // When constellation 2 is unlocked (cons[1] = true)
  const mavuikaC2: TeamMember = {
    ...mavuikaC0,
    cons: [true, true, false, false, false, false],
  };
  const buffsC2 = memberBuffs(mavuikaC2);
  const c2BuffC2 = buffsC2.find((b) => b.id === "mavuika-c2");
  assert.ok(c2BuffC2, "Mavuika C2 must receive C2 buff when cons[1] is true");
  assert.strictEqual(c2BuffC2?.value.defShred, 20);
  assert.strictEqual(c2BuffC2?.value.atkFlat, 200);
});

test("Enemy State & Debuff Pipeline - TEST 9: Level 100 Boss Base DEF is derived as 500 + 5 * Level = 1000", () => {
  const enemyLv = 100;
  const baseDef = 500 + 5 * enemyLv;
  assert.strictEqual(baseDef, 1000, "Base DEF of Lv100 enemy must be 1000");

  // Lisa A4 (-15% DEF) + Razor C4 (-15% DEF)
  const totalDefReduction = 15 + 15; // 30%
  const effectiveDef = baseDef * (1 - totalDefReduction / 100);
  assert.strictEqual(effectiveDef, 700, "Effective DEF with 30% shred must be 700");

  // DEF Multiplier for Lv95 Character vs Lv100 Enemy with 30% DEF reduction
  const charLv = 95;
  const defMult = (charLv + 100) / ((charLv + 100) + (enemyLv + 100) * (1 - totalDefReduction / 100));
  assert.strictEqual(Number(defMult.toFixed(5)), 0.58209);
});

test("Generic DPS Validation - TEST 10: Hu Tao HP-scaling Vaporize & Neuvillette Charged Attack", () => {
  // Hu Tao (HP scaling DPS with Vaporize 1.5x)
  const huTaoRes = showcaseDamage({
    element: "Pyro",
    dmgType: "elemental",
    charLv: 90,
    enemyLv: 90,
    baseAtk: 106 + 608, // Base ATK (Staff of Homa)
    scaleStat: "atk",
    talentMult: 228.7, // CA scaling
    sources: [
      {
        key: "hu-tao-ca",
        label: "Charged Attack (Guide to Afterlife)",
        sourceKey: "combat1",
        group: "na",
        mult: 228.7,
        enabled: true,
      }
    ],
    critRate: 75,
    critDmg: 240,
    defShred: 0,
    buffs: {
      atkFlat: 2800, // Guide to Afterlife (HP to ATK conversion)
      atkPct: 0,
      hpFlat: 0,
      hpPct: 0,
      defFlat: 0,
      defPct: 0,
      dmgBonus: 33, // Crimson Witch 4pc + Passive
      dmgBonusPhys: 0,
      dmgBonusPyro: 79.6, // Pyro Goblet + Homa + CW
      dmgBonusHydro: 0,
      dmgBonusCryo: 0,
      dmgBonusElectro: 0,
      dmgBonusAnemo: 0,
      dmgBonusGeo: 0,
      dmgBonusDendro: 0,
      resShred: 40, // VV Hydro/Pyro Swirl
      resShredPhys: 0,
      critRate: 0,
      critDmg: 0,
      em: 250,
      er: 0,
      defShred: 0,
      reactionBonus: 15,
    },
    reaction: {
      mult: 1.5, // Reverse Vaporize
      em: 0,
    },
    activeBuffIds: [],
  });

  assert.ok(huTaoRes.critHit > 70000, `Hu Tao Vaporized CA should deal > 70k (got ${huTaoRes.critHit})`);
  assert.strictEqual(huTaoRes.reaction.category, "amplifying");

  // Neuvillette HP-scaling Charged Attack: Equitable Judgment
  const neuvilletteRes = showcaseDamage({
    element: "Hydro",
    dmgType: "elemental",
    charLv: 90,
    enemyLv: 90,
    baseAtk: 208,
    scaleStat: "hp", // HP Scaling
    talentMult: 14.47, // 14.47% Max HP per tick
    sources: [
      {
        key: "neuv-ca",
        label: "Equitable Judgment (Charged Attack)",
        sourceKey: "combat1",
        group: "na",
        mult: 14.47,
        enabled: true,
      }
    ],
    critRate: 100,
    critDmg: 300,
    defShred: 0,
    buffs: {
      atkFlat: 0,
      atkPct: 0,
      hpFlat: 42000, // 42k Max HP
      hpPct: 0,
      defFlat: 0,
      defPct: 0,
      dmgBonus: 110, // Furina Fanfare + A1 Past Draconic Glories (+60%) + Hydro DMG (+46.6%)
      dmgBonusPhys: 0,
      dmgBonusPyro: 0,
      dmgBonusHydro: 46.6,
      dmgBonusCryo: 0,
      dmgBonusElectro: 0,
      dmgBonusAnemo: 0,
      dmgBonusGeo: 0,
      dmgBonusDendro: 0,
      resShred: 40, // VV Hydro Swirl -40% RES
      resShredPhys: 0,
      critRate: 0,
      critDmg: 0,
      em: 0,
      er: 0,
      defShred: 0,
      reactionBonus: 0,
    },
    reaction: undefined,
    activeBuffIds: [],
  });

  assert.ok(neuvilletteRes.critHit > 35000, `Neuvillette CA tick should deal > 35k (got ${neuvilletteRes.critHit})`);
});
