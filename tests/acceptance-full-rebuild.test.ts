import test from "node:test";
import assert from "node:assert/strict";
import {
  CHARACTER_BASE_DATABASE,
  DEFAULT_1STAR_WEAPONS,
  getCharacterBaseData,
  interpolateCharacterBaseStats,
  calculateWeaponBaseAtk,
  resolveCharacterStats,
} from "../lib/stat-engine";
import {
  showcaseDamage,
  DEFAULT_ENEMY_RES,
  amplifyingEmBonus,
  type DamageEvent,
  type ShowcaseBossState,
  type EnemyState,
} from "../lib/damage";
import {
  calculateCritValue,
  applyArtifactSetBonus,
  createDefaultArtifactPiece,
  type DetailedArtifactPiece,
} from "../lib/artifact-engine";
import {
  getArtifactMainStatValue,
  getSubstatRollValue,
  ARTIFACT_MAX_LEVEL_BY_RARITY,
} from "../lib/artifact-db";
import {
  getAvailableReactions,
  computeReaction,
} from "../lib/reactions";
import {
  findDefaultWeapon,
  memberBaseAtk,
  aggregateTeam,
  type TeamMember,
} from "../lib/team";

test("Acceptance 1: Default 1-Star Weapons for all 5 weapon types", () => {
  const dummyWeapons = [
    { id: "w-dull", name: "Dull Blade", type: "Sword", rarity: 1, baseAtk: 23 },
    { id: "w-waster", name: "Waster Greatsword", type: "Claymore", rarity: 1, baseAtk: 23 },
    { id: "w-beg", name: "Beginner's Protector", type: "Polearm", rarity: 1, baseAtk: 23 },
    { id: "w-hunter", name: "Hunter's Bow", type: "Bow", rarity: 1, baseAtk: 23 },
    { id: "w-app", name: "Apprentice's Notes", type: "Catalyst", rarity: 1, baseAtk: 23 },
  ];

  const sword = findDefaultWeapon(dummyWeapons, "Sword");
  assert.equal(sword?.name, "Dull Blade");
  assert.equal(sword?.baseAtk, 23);

  const claymore = findDefaultWeapon(dummyWeapons, "Claymore");
  assert.equal(claymore?.name, "Waster Greatsword");
  assert.equal(claymore?.baseAtk, 23);

  const polearm = findDefaultWeapon(dummyWeapons, "Polearm");
  assert.equal(polearm?.name, "Beginner's Protector");
  assert.equal(polearm?.baseAtk, 23);

  const bow = findDefaultWeapon(dummyWeapons, "Bow");
  assert.equal(bow?.name, "Hunter's Bow");
  assert.equal(bow?.baseAtk, 23);

  const catalyst = findDefaultWeapon(dummyWeapons, "Catalyst");
  assert.equal(catalyst?.name, "Apprentice's Notes");
  assert.equal(catalyst?.baseAtk, 23);
});

test("Acceptance 2: Character Stat Resolution (Mavuika Lv90, A6, 1★ Claymore)", () => {
  const mavRes = resolveCharacterStats({
    charId: "mavuika",
    charName: "Mavuika",
    weaponType: "Claymore",
    vision: "Pyro",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "1-star-default",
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

  // Base stats check
  assert.equal(mavRes.charBaseAtk, 358.77);
  assert.equal(mavRes.weaponBaseAtk, 23);
  assert.equal(mavRes.totalBaseAtk, 381.77);
  assert.equal(mavRes.charBaseHp, 12552);
  assert.equal(mavRes.charBaseDef, 791.61);

  // Stats table check
  assert.equal(mavRes.resolvedStats.hp, 12552);
  assert.equal(mavRes.resolvedStats.atk, 382);
  assert.equal(mavRes.resolvedStats.def, 792);
  assert.equal(mavRes.resolvedStats.critRate, 5.0);
  assert.equal(mavRes.resolvedStats.critDmg, 88.4); // 50 base + 38.4 ascension
  assert.equal(mavRes.resolvedStats.er, 100.0);
  assert.equal(mavRes.resolvedStats.em, 0);

  // Before / After & Diff
  assert.equal(mavRes.beforeBuffs.atk, 382);
  assert.equal(mavRes.afterBuffs.atk, 382);
  assert.equal(mavRes.diff.atk, 0);

  // Source Provenance
  assert.ok(mavRes.statBreakdowns.atk.sources.length >= 2);
  assert.ok(mavRes.statBreakdowns.critDmg.sources.some((s: { type: string }) => s.type === "ascension"));
});

test("Acceptance 3: Symmetrical Support Stat Resolution (Bennett, Citlali, Xilonen)", () => {
  // Bennett
  const benRes = resolveCharacterStats({
    charId: "bennett",
    charName: "Bennett",
    weaponType: "Sword",
    vision: "Pyro",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "aquila-favonia",
      weaponName: "Aquila Favonia",
      weaponType: "Sword",
      rarity: 5,
      level: 90,
      baseAtk: 674,
      secondaryStat: "dmgBonusPhys",
      secondaryValue: 41.3,
      refinement: 1,
      passiveEnabled: true,
    },
    artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
    modifiers: { additionalStats: {}, buffs: [], debuffs: [], food: {} },
  });

  assert.equal(benRes.charBaseAtk, 191.16);
  assert.equal(benRes.weaponBaseAtk, 674);
  assert.equal(benRes.totalBaseAtk, 865.16);
  assert.equal(benRes.resolvedStats.er, 126.7); // 100 + 26.7 ascension

  // Citlali
  const citRes = resolveCharacterStats({
    charId: "citlali",
    charName: "Citlali",
    weaponType: "Catalyst",
    vision: "Cryo",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "1-star-default",
      weaponName: "Apprentice's Notes",
      weaponType: "Catalyst",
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
  assert.equal(citRes.charBaseAtk, 316.53);
  assert.equal(citRes.resolvedStats.em, 115); // 115.2 ascension

  // Xilonen
  const xilRes = resolveCharacterStats({
    charId: "xilonen",
    charName: "Xilonen",
    weaponType: "Sword",
    vision: "Geo",
    level: 90,
    ascension: 6,
    weapon: {
      weaponId: "1-star-default",
      weaponName: "Dull Blade",
      weaponType: "Sword",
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
  assert.equal(xilRes.charBaseDef, 941.60);
  assert.equal(xilRes.resolvedStats.defPct, 28.8); // 28.8% ascension
});

test("Acceptance 4: Artifact Engine (Roll Tiers, Level Caps, CV metric, Smart Set Builder)", () => {
  // Level caps
  assert.equal(ARTIFACT_MAX_LEVEL_BY_RARITY[1], 4);
  assert.equal(ARTIFACT_MAX_LEVEL_BY_RARITY[4], 16);
  assert.equal(ARTIFACT_MAX_LEVEL_BY_RARITY[5], 20);

  // Main stat value calculation
  const atkPlumeLv20 = getArtifactMainStatValue(5, "atkFlat", 20);
  assert.equal(atkPlumeLv20, 311);

  const hpFlowerLv20 = getArtifactMainStatValue(5, "hpFlat", 20);
  assert.equal(hpFlowerLv20, 4780);

  const critDmgCircletLv20 = getArtifactMainStatValue(5, "critDmg", 20);
  assert.equal(critDmgCircletLv20, 62.2);

  // Substat roll tiers
  const crLow = getSubstatRollValue("critRate", 5, "low");
  const crMid = getSubstatRollValue("critRate", 5, "mid");
  const crHigh = getSubstatRollValue("critRate", 5, "high");
  assert.equal(crLow, 2.7);
  assert.equal(crMid, 3.1);
  assert.equal(crHigh, 3.9);

  // Crit Value evaluation
  const cv = calculateCritValue([
    { stat: "critRate", value: 10.5 },
    { stat: "critDmg", value: 21.0 },
    { stat: "atkPct", value: 15.0 },
  ]);
  assert.equal(cv, 42.0); // 10.5 * 2 + 21.0

  // Smart Set Builder
  const initialPieces: DetailedArtifactPiece[] = [
    createDefaultArtifactPiece("flower", "gladiator", "Gladiator's Finale"),
    createDefaultArtifactPiece("plume", "gladiator", "Gladiator's Finale"),
    createDefaultArtifactPiece("sands", "", "None"),
    { ...createDefaultArtifactPiece("goblet", "crimson", "Crimson Witch"), locked: true }, // Locked goblet
    createDefaultArtifactPiece("circlet", "", "None"),
  ];

  const apply4pc = applyArtifactSetBonus(initialPieces, "obsidian", "Obsidian Codex", 4);
  assert.equal(apply4pc.needsUserConfirmation, false);
  // Off-set locked goblet should be preserved!
  const goblet = apply4pc.updatedPieces.find((p) => p.slot === "goblet");
  assert.equal(goblet?.setId, "crimson");
  assert.equal(goblet?.locked, true);

  // The other 4 pieces should now be Obsidian Codex
  const obsidianCount = apply4pc.updatedPieces.filter((p) => p.setId === "obsidian").length;
  assert.equal(obsidianCount, 4);
});

test("Acceptance 5: Damage Event & Calculation Diagnostics (No artificial fake fallbacks)", () => {
  const bossState: ShowcaseBossState = {
    id: "test-boss",
    name: "Standard Boss",
    res: 10,
    resPhys: 10,
    level: 90,
  };

  // Case A: Valid calculation with real damage
  const result = showcaseDamage({
    baseAtk: 2000,
    scaleStat: "atk",
    talentMult: 500, // 500% burst
    critRate: 80,
    critDmg: 200,
    charLv: 90,
    state: bossState,
    stacks: 0,
    stackPer: 0,
    activeBuffIds: [],
    dmgType: "elemental",
    element: "Pyro",
  });

  assert.ok(result.nonCrit > 0);
  assert.ok(result.critHit > result.nonCrit);
  assert.ok(result.expected > result.nonCrit && result.expected < result.critHit);
  assert.equal(result.diagnosticReason, undefined);

  // Check structured DamageEvent
  assert.ok(result.damageEvent);
  assert.equal(result.damageEvent.scalingStat, "atk");
  assert.equal(result.damageEvent.scalingValue, 2000);
  assert.equal(result.damageEvent.talentMultiplier, 5.0);
  assert.equal(result.damageEvent.damageBonus, 100);

  // Case B: Zero multiplier diagnostic
  const zeroResult = showcaseDamage({
    baseAtk: 2000,
    scaleStat: "atk",
    talentMult: 0, // 0% multiplier
    critRate: 80,
    critDmg: 200,
    charLv: 90,
    state: bossState,
    stacks: 0,
    stackPer: 0,
    activeBuffIds: [],
    dmgType: "elemental",
    element: "Pyro",
  });

  assert.equal(zeroResult.critHit, 0);
  assert.equal(zeroResult.expected, 0);
  assert.ok(zeroResult.diagnosticReason?.includes("Talent scaling multiplier is 0%"));
});

test("Acceptance 6: Full Team Buff Propagation Scenario (Mavuika + Citlali + Xilonen + Bennett)", () => {
  // Support 1: Bennett (C1, Talent 10 Burst + Aquila Favonia)
  const bennettMember: TeamMember = {
    id: "bennett",
    charId: "bennett",
    charName: "Bennett",
    element: "Pyro",
    weaponType: "Sword",
    weaponId: "aquila-favonia",
    weaponName: "Aquila Favonia",
    weaponBaseAtk: 674,
    refinement: 1,
    baseAtk: 191,
    cons: [true, false, false, false, false, true], // C1 & C6
    pieces: ["noblesse-oblige", "noblesse-oblige", "noblesse-oblige", "noblesse-oblige", ""],
    artifacts: [],
    stats: {
      atk: 865, hp: 25000, em: 100, def: 800, er: 200, critRate: 50, critDmg: 100,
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

  // Support 2: Xilonen (C2, Talent 10 Skill)
  const xilonenMember: TeamMember = {
    id: "xilonen",
    charId: "xilonen",
    charName: "Xilonen",
    element: "Geo",
    weaponType: "Sword",
    weaponId: "peak-patrol-song",
    weaponName: "Peak Patrol Song",
    weaponBaseAtk: 542,
    refinement: 1,
    baseAtk: 219,
    cons: [false, true, false, false, false, false], // C2
    pieces: ["scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", "scroll-of-the-hero-of-cinder-city", ""],
    artifacts: [],
    stats: {
      atk: 1000, hp: 20000, em: 50, def: 3200, er: 140, critRate: 30, critDmg: 90,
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

  // Support 3: Citlali (C2, A4)
  const citlaliMember: TeamMember = {
    id: "citlali",
    charId: "citlali",
    charName: "Citlali",
    element: "Cryo",
    weaponType: "Catalyst",
    weaponId: "starcallers-watch",
    weaponName: "Starcaller's Watch",
    weaponBaseAtk: 542,
    refinement: 1,
    baseAtk: 316,
    cons: [false, true, false, false, false, false], // C2
    pieces: ["", "", "", "", ""],
    artifacts: [],
    stats: {
      atk: 1200, hp: 18000, em: 800, def: 800, er: 160, critRate: 20, critDmg: 70,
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

  // Aggregate all team buffs reaching Mavuika
  const teamAgg = aggregateTeam([bennettMember, xilonenMember, citlaliMember], {
    resonanceOn: { "pyro-res": true },
    resonanceBuffs: [],
  });

  // Verification of buffs exported to Main DPS
  assert.ok(teamAgg.atkFlat > 1000, "Bennett Q Flat ATK buff should exceed 1000");
  assert.ok(teamAgg.resShred >= 36, "Xilonen RES shred should be >= 36%");
  assert.ok(teamAgg.em >= 250, "Citlali C2 should provide >= 250 EM");
  assert.ok(teamAgg.critDmg >= 60, "Xilonen C2 Cryo should provide >= 60% CDMG");
  assert.ok(teamAgg.dmgBonusPyro >= 15, "Bennett C6 should provide 15% Pyro DMG");

  // End-to-end Mavuika Burst Melt hit
  const enemy: EnemyState = {
    level: 100,
    res: { ...DEFAULT_ENEMY_RES },
    resPhys: 10,
    currentHp: 20000000,
    maxHp: 20000000,
    aura: "cryo",
    status: "none",
  };

  const reaction = computeReaction(
    {
      reactionId: "melt",
      triggerCharacter: "Mavuika",
      triggerElement: "pyro",
      auraElement: "cryo",
      triggerEM: 300 + teamAgg.em,
      triggerLevel: 90,
      enabled: true,
    },
    {
      baseHit: 0,
      dmgBonusTotal: 100 + teamAgg.dmgBonus + teamAgg.dmgBonusPyro,
      defMult: 0.5,
      reactionBonus: 0,
      resForElement: () => 1.0,
    }
  );

  assert.equal(reaction.category, "amplifying");
  assert.ok(reaction.mult > 2.0, "Forward Melt (2.0x) with EM should exceed 2.0x multiplier");

  const finalCalc = showcaseDamage({
    baseAtk: 358.77 + 542, // Mavuika + 5★ Weapon
    scaleStat: "atk",
    talentMult: 800, // 800% Burst
    critRate: 80,
    critDmg: 200,
    charLv: 90,
    state: { id: "boss", name: "Boss", res: 10, resPhys: 10, level: 100 },
    stacks: 0,
    stackPer: 0,
    activeBuffIds: [],
    buffs: teamAgg,
    dmgType: "elemental",
    element: "Pyro",
    enemyState: enemy,
    reactionScenario: {
      reactionId: "melt",
      triggerCharacter: "Mavuika",
      triggerElement: "pyro",
      auraElement: "cryo",
      triggerEM: 300 + teamAgg.em,
      triggerLevel: 90,
      enabled: true,
    },
  });

  assert.ok(finalCalc.critHit > 100000, `Expected massive showcase damage, got ${finalCalc.critHit}`);
  assert.ok(finalCalc.expected > 0);
  assert.equal(finalCalc.diagnosticReason, undefined);
});
