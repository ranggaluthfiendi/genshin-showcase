import type { AggregatedBuffs } from "@/lib/damage";
import type { BuffScope, EditableBuff, TeamBuffValue } from "@/lib/team";

export type CharacterRole = "main-dps" | "support" | "optional-support";

export type TalentKey = "na" | "skill" | "burst";

export type TalentLevels = Record<TalentKey, number>;

export type TalentModifier = {
  source: string;
  targetTalent: TalentKey;
  value: number;
  condition?: string;
  enabled: boolean;
};

export type ArtifactPieceState = {
  setId: string;
  level: number;
  mainStat: string;
  mainStatValue: number;
  substats: { stat: string; value: number; isPercent: boolean }[];
};

export type ArtifactSetSlot = {
  setId: string;
  bonus: "4pc" | "2pc";
  on: boolean;
};

export type WeaponState = {
  weaponId: string;
  weaponName: string;
  weaponType: string;
  rarity: number;
  level: number;
  baseAtk: number;
  secondaryStat: string;
  secondaryValue: number;
  refinement: number;
  passiveEnabled: boolean;
  passiveName: string;
  passiveText: string;
};

export type FoodState = {
  foodId: string;
  name: string;
  target: string;
  effects: Partial<AggregatedBuffs>;
  enabled: boolean;
};

export type CustomEffect = {
  id: string;
  name: string;
  source: string;
  target: string;
  stat: keyof AggregatedBuffs;
  value: number;
  unit: string;
  stack: number;
  condition: string;
  enabled: boolean;
};

export type CharacterStats = {
  hp: number;
  hpPct: number;
  hpFlat: number;
  atk: number;
  atkPct: number;
  atkFlat: number;
  def: number;
  defPct: number;
  defFlat: number;
  em: number;
  er: number;
  critRate: number;
  critDmg: number;
  dmgBonus: number;
  dmgBonusPhys: number;
  dmgBonusPyro: number;
  dmgBonusHydro: number;
  dmgBonusCryo: number;
  dmgBonusElectro: number;
  dmgBonusAnemo: number;
  dmgBonusGeo: number;
  dmgBonusDendro: number;
  dmgBonusNa: number;
  dmgBonusCa: number;
  dmgBonusPlunge: number;
  dmgBonusSkill: number;
  dmgBonusBurst: number;
  reactionBonus: number;
  resShred: number;
  resShredPhys: number;
  defShred: number;
  shieldStrength: number;
  healingBonus: number;
  incomingHealing: number;
};

export const EMPTY_STATS: CharacterStats = {
  hp: 0, hpPct: 0, hpFlat: 0,
  atk: 0, atkPct: 0, atkFlat: 0,
  def: 0, defPct: 0, defFlat: 0,
  em: 0, er: 100,
  critRate: 5, critDmg: 50,
  dmgBonus: 0, dmgBonusPhys: 0,
  dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
  dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
  dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0,
  dmgBonusSkill: 0, dmgBonusBurst: 0,
  reactionBonus: 0,
  resShred: 0, resShredPhys: 0, defShred: 0,
  shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
};

export type CharacterState = {
  id: string;
  role: CharacterRole;
  charId: string;
  charName: string;
  element: string;
  weaponType: string;
  level: number;
  ascension: number;
  constellation: number;
  constellationStates: boolean[];
  talents: TalentLevels;
  weapon: WeaponState;
  artifacts: ArtifactSetSlot[];
  pieces: string[];
  stats: CharacterStats;
  statOverrides: Partial<CharacterStats>;
  enabled: Record<string, boolean>;
  buffs: EditableBuff[];
  customEffects: CustomEffect[];
  food: FoodState | null;
};

export function emptyWeaponState(weaponType: string = "Sword"): WeaponState {
  return {
    weaponId: "1-star-default",
    weaponName: weaponType === "Claymore" ? "Waster Greatsword" : weaponType === "Polearm" ? "Beginner's Protector" : weaponType === "Bow" ? "Hunter's Bow" : weaponType === "Catalyst" ? "Apprentice's Notes" : "Dull Blade",
    weaponType: weaponType || "Sword",
    rarity: 1,
    level: 1,
    baseAtk: 23,
    secondaryStat: "",
    secondaryValue: 0,
    refinement: 1,
    passiveEnabled: true,
    passiveName: "",
    passiveText: "",
  };
}

export function emptyCharacterState(id: string, role: CharacterRole): CharacterState {
  return {
    id, role,
    charId: "", charName: "", element: "", weaponType: "Sword",
    level: 90, ascension: 6, constellation: 0,
    constellationStates: [false, false, false, false, false, false],
    talents: { na: 10, skill: 10, burst: 10 },
    weapon: emptyWeaponState("Sword"),
    artifacts: [],
    pieces: ["", "", "", "", ""],
    stats: { ...EMPTY_STATS },
    statOverrides: {},
    enabled: {},
    buffs: [],
    customEffects: [],
    food: null,
  };
}

export type BuffSource = {
  sourceName: string;
  sourceType: "character" | "weapon" | "artifact" | "constellation" | "food" | "potion" | "custom" | "resonance" | "kit" | "passive";
  scope: BuffScope;
  value: TeamBuffValue;
  desc: string;
  enabled: boolean;
};

export type StatBreakdown = {
  base: number;
  sources: { name: string; type: string; value: number }[];
  final: number;
};

export type ResolvedCombatState = {
  stats: CharacterStats;
  effectiveTalents: TalentLevels;
  activeEffects: BuffSource[];
  statBreakdowns: Record<string, StatBreakdown>;
  teamBuffs: AggregatedBuffs;
  selfBuffs: AggregatedBuffs;
  beforeBuffs: CharacterStats;
  afterBuffs: CharacterStats;
};

export type DamageBreakdown = {
  baseDamage: number;
  scalingStat: string;
  scalingStatValue: number;
  talentMult: number;
  dmgBonusTotal: number;
  critRate: number;
  critDmg: number;
  critMultiplier: number;
  reactionMult: number;
  em: number;
  emBonus: number;
  defMult: number;
  resMult: number;
  defShred: number;
  resShred: number;
  nonCrit: number;
  critHit: number;
  expected: number;
  sources: { name: string; value: number; label: string }[];
};

export function characterStatsToAggregatedBuffs(stats: CharacterStats): AggregatedBuffs {
  return {
    atkFlat: stats.atkFlat,
    atkPct: stats.atkPct,
    defPct: stats.defPct,
    defFlat: stats.defFlat,
    hpPct: stats.hpPct,
    hpFlat: stats.hpFlat,
    dmgBonus: stats.dmgBonus,
    dmgBonusPhys: stats.dmgBonusPhys,
    dmgBonusPyro: stats.dmgBonusPyro,
    dmgBonusHydro: stats.dmgBonusHydro,
    dmgBonusCryo: stats.dmgBonusCryo,
    dmgBonusElectro: stats.dmgBonusElectro,
    dmgBonusAnemo: stats.dmgBonusAnemo,
    dmgBonusGeo: stats.dmgBonusGeo,
    dmgBonusDendro: stats.dmgBonusDendro,
    resShred: stats.resShred,
    resShredPhys: stats.resShredPhys,
    critRate: stats.critRate,
    critDmg: stats.critDmg,
    em: stats.em,
    er: stats.er,
    defShred: stats.defShred,
    reactionBonus: stats.reactionBonus,
  };
}
