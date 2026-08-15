import test from "node:test";
import assert from "node:assert/strict";

import {
  SUPPORT_KITS,
  memberBuffs,
  aggregateTeam,
  type TeamMember,
} from "@/lib/team";
import { defMultiplier, showcaseDamage } from "@/lib/damage";
import { getValidAscension, getBaseTalentLevelCap } from "@/lib/stat-engine";

test("Numeric Input & Progression: Natural typing and level bounds behavior", () => {
  // Test 1: Level bounds validation
  assert.equal(getValidAscension(90, 6), 6);
  assert.equal(getValidAscension(80, 5), 5);
  assert.equal(getValidAscension(80, 6), 6);
  assert.equal(getValidAscension(1, 0), 0);

  // Test 2: Talent caps corresponding to ascension
  assert.equal(getBaseTalentLevelCap(90), 10);
  assert.equal(getBaseTalentLevelCap(80), 10);
  assert.equal(getBaseTalentLevelCap(70), 8);
  assert.equal(getBaseTalentLevelCap(1), 1);
});

test("Effect Audit: Lisa A4 Static Electricity Field (-15% Enemy DEF) Verification", () => {
  const memberLisa: TeamMember = {
    id: "lisa-support",
    charId: "lisa",
    charName: "Lisa",
    element: "Electro",
    weaponType: "Catalyst",
    weaponId: "magic-guide",
    weaponName: "Magic Guide",
    weaponBaseAtk: 354,
    refinement: 5,
    baseAtk: 232,
    cons: [false, false, false, false, false, false],
    pieces: [],
    artifacts: [],
    stats: {
      atk: 1000,
      hp: 15000,
      em: 200,
      def: 600,
      er: 140,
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
      dmgBonusElectro: 24,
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
    enabled: {
      "lisa-a4": true,
    },
    buffs: [],
  };

  // 1. Resolve Lisa's buffs
  const buffs = memberBuffs(memberLisa);
  const a4Buff = buffs.find((b) => b.id === "lisa-a4");

  assert.ok(a4Buff, "Lisa A4 Static Electricity Field must be present in memberBuffs");
  assert.equal(a4Buff.value.defShred, 15, "Lisa A4 must provide 15% DEF Shred");
  assert.equal(a4Buff.scope, "team", "Lisa A4 must apply to the team");
  assert.equal(a4Buff.conditionTarget, "enemy", "Lisa A4 condition target is enemy (hit by Lightning Rose)");
  assert.equal(a4Buff.effectTarget, "enemy", "Lisa A4 effect target is enemy (reduced enemy DEF)");
  assert.equal(a4Buff.trigger, "Lightning Rose hit");
  assert.equal(a4Buff.durationInfo?.seconds, 10);

  // 2. Aggregation in team
  const teamBuffActive = aggregateTeam([memberLisa]);
  assert.equal(teamBuffActive.defShred, 15, "Team aggregated DEF Shred must be 15% when Lisa A4 is active");

  // 3. DEF Multiplier formula check
  const defMultBase = defMultiplier(90, 100, 0);
  const defMultWithLisa = defMultiplier(90, 100, 15);
  assert.ok(defMultWithLisa > defMultBase, "DEF multiplier with Lisa A4 must be higher than base");
  // Exact calculation:
  // Base: (90+100) / ((90+100) + (100+100)) = 190 / 390 = 0.487179
  // With -15% DEF: (90+100) / ((90+100) + 200 * (1 - 0.15)) = 190 / (190 + 170) = 190 / 360 = 0.527777
  assert.ok(Math.abs(defMultWithLisa - 190 / 360) < 1e-5);

  // 4. Toggle Lisa A4 OFF
  const memberLisaDisabled = {
    ...memberLisa,
    enabled: { "lisa-a4": false },
  };
  const teamBuffDisabled = aggregateTeam([memberLisaDisabled]);
  assert.equal(teamBuffDisabled.defShred, 0, "Team DEF Shred must be 0% when Lisa A4 is toggled OFF");

  // 5. Verify Main DPS damage calculation with and without Lisa A4
  const dpsBaseInput = {
    charName: "Mavuika",
    element: "Pyro" as const,
    scaleStat: "atk" as const,
    baseAtk: 2000,
    talentMult: 500,
    critRate: 100,
    critDmg: 150,
    charLv: 90,
    enemyLv: 100,
    dmgType: "elemental" as const,
  };

  const dmgWithLisa = showcaseDamage({
    ...dpsBaseInput,
    buffs: teamBuffActive,
  });

  const dmgWithoutLisa = showcaseDamage({
    ...dpsBaseInput,
    buffs: teamBuffDisabled,
  });

  assert.ok(dmgWithLisa.expected > dmgWithoutLisa.expected, "Main DPS damage must be higher with Lisa A4 active");
  const damageRatio = dmgWithLisa.expected / dmgWithoutLisa.expected;
  assert.ok(Math.abs(damageRatio - (190 / 360) / (190 / 390)) < 1e-3, "Damage ratio must strictly match the DEF multiplier ratio");
});

test("Effect Audit: Condition Target vs Effect Target Distinct Semantics", () => {
  // Lisa: Enemy hit -> Enemy DEF reduced
  const lisaDef = SUPPORT_KITS.Lisa.find((d) => d.id === "lisa-a4")!;
  assert.equal(lisaDef.conditionTarget, "enemy");
  assert.equal(lisaDef.effectTarget, "enemy");

  // Citlali: Frozen/Melt triggered -> Enemy RES reduced
  const citlaliDef = SUPPORT_KITS.Citlali.find((d) => d.id === "citlali-a4")!;
  assert.equal(citlaliDef.conditionTarget, "enemy");
  assert.equal(citlaliDef.effectTarget, "enemy");

  // Zhongli: Shield active -> Enemy RES reduced
  const zhongliDef = SUPPORT_KITS.Zhongli.find((d) => d.id === "zhongli-shield")!;
  assert.equal(zhongliDef.conditionTarget, "enemy");
  assert.equal(zhongliDef.effectTarget, "enemy");

  // Bennett: Field active -> Party character ATK buffed
  const bennettDef = SUPPORT_KITS.Bennett.find((d) => d.id === "bennett-q")!;
  assert.equal(bennettDef.scope, undefined); // Defaults to team

  // Klee C2: Jumpy Dumpty hit -> Enemy DEF reduced
  const kleeC2 = SUPPORT_KITS.Klee.find((d) => d.id === "klee-c2")!;
  assert.equal(kleeC2.conditionTarget, "enemy");
  assert.equal(kleeC2.effectTarget, "enemy");
  assert.equal(typeof kleeC2.value === "object" ? kleeC2.value.defShred : undefined, 23);

  // Ayaka C4: Soumetsu hit -> Enemy DEF reduced
  const ayakaC4 = SUPPORT_KITS["Kamisato Ayaka"].find((d) => d.id === "ayaka-c4")!;
  assert.equal(ayakaC4.conditionTarget, "enemy");
  assert.equal(ayakaC4.effectTarget, "enemy");
  assert.equal(typeof ayakaC4.value === "object" ? ayakaC4.value.defShred : undefined, 30);

  // Nahida C2: Quicken/Aggravate/Spread -> Enemy DEF reduced
  const nahidaC2 = SUPPORT_KITS.Nahida.find((d) => d.id === "nahida-c2")!;
  assert.equal(nahidaC2.conditionTarget, "enemy");
  assert.equal(nahidaC2.effectTarget, "enemy");
  assert.equal(typeof nahidaC2.value === "object" ? nahidaC2.value.defShred : undefined, 30);
});

test("Effect Audit: Multi-Source DEF Shred Stacking", () => {
  // Stacking Lisa A4 (-15%) + Klee C2 (-23%) + Razor C4 (-15%) = 53% DEF Shred
  const memberLisa: TeamMember = {
    id: "lisa",
    charId: "lisa",
    charName: "Lisa",
    element: "Electro",
    weaponType: "Catalyst",
    weaponId: "magic-guide",
    weaponName: "Magic Guide",
    weaponBaseAtk: 354,
    refinement: 1,
    baseAtk: 232,
    stats: {} as any,
    cons: [false, false, false, false, false, false],
    pieces: [],
    artifacts: [],
    enabled: { "lisa-a4": true },
    buffs: [],
  };

  const memberKlee: TeamMember = {
    id: "klee",
    charId: "klee",
    charName: "Klee",
    element: "Pyro",
    weaponType: "Catalyst",
    weaponId: "magic-guide",
    weaponName: "Magic Guide",
    weaponBaseAtk: 354,
    refinement: 1,
    baseAtk: 311,
    stats: {} as any,
    cons: [true, true, false, false, false, false], // C2 active
    pieces: [],
    artifacts: [],
    enabled: { "klee-c2": true },
    buffs: [],
  };

  const memberRazor: TeamMember = {
    id: "razor",
    charId: "razor",
    charName: "Razor",
    element: "Electro",
    weaponType: "Claymore",
    weaponId: "white-tassel",
    weaponName: "White Tassel",
    weaponBaseAtk: 401,
    refinement: 1,
    baseAtk: 234,
    stats: {} as any,
    cons: [true, true, true, true, false, false], // C4 active
    pieces: [],
    artifacts: [],
    enabled: { "razor-c4": true },
    buffs: [],
  };

  const team = aggregateTeam([memberLisa, memberKlee, memberRazor]);
  assert.equal(team.defShred, 15 + 23 + 15, "15% + 23% + 15% = 53% DEF Shred");

  const multStacked = defMultiplier(90, 100, team.defShred);
  // (90+100) / ((90+100) + 200 * (1 - 0.53)) = 190 / (190 + 94) = 190 / 284 = 0.6690
  assert.ok(Math.abs(multStacked - 190 / 284) < 1e-4);
});
