/* Artifact Database & Data Tables for Genshin Impact Artifact Engine */

export type ArtifactSlotType = "flower" | "plume" | "sands" | "goblet" | "circlet";

export type SubstatTier = "low" | "mid" | "high";

export interface ArtifactMainStatEntry {
  rarity: number; // 1 to 5
  slot: ArtifactSlotType;
  stat: string;
  level: number;
  value: number;
}

export interface SubstatRollValue {
  stat: string;
  rarity: number;
  tier: SubstatTier;
  value: number;
}

/** Maximum artifact level allowed based on rarity (Genshin Impact rules) */
export const ARTIFACT_MAX_LEVEL_BY_RARITY: Record<number, number> = {
  1: 4,
  2: 4,
  3: 12,
  4: 16,
  5: 20,
};

/** Valid main stats for each slot */
export const VALID_MAIN_STATS_BY_SLOT: Record<ArtifactSlotType, string[]> = {
  flower: ["hpFlat"],
  plume: ["atkFlat"],
  sands: ["hpPct", "atkPct", "defPct", "er", "em"],
  goblet: [
    "hpPct", "atkPct", "defPct", "em",
    "dmgBonusPyro", "dmgBonusHydro", "dmgBonusCryo", "dmgBonusElectro",
    "dmgBonusAnemo", "dmgBonusGeo", "dmgBonusDendro", "dmgBonusPhys"
  ],
  circlet: ["critRate", "critDmg", "healingBonus", "hpPct", "atkPct", "defPct", "em"],
};

/** Standard 5-Star Main Stat Progression at Lv0 and Lv20 (Intermediate levels interpolated linearly) */
const MAIN_STAT_5STAR_BASE: Record<string, { min: number; max: number }> = {
  hpFlat: { min: 717, max: 4780 },
  atkFlat: { min: 47, max: 311 },
  hpPct: { min: 7.0, max: 46.6 },
  atkPct: { min: 7.0, max: 46.6 },
  defPct: { min: 8.7, max: 58.3 },
  er: { min: 7.8, max: 51.8 },
  em: { min: 28, max: 187 },
  critRate: { min: 4.7, max: 31.1 },
  critDmg: { min: 9.3, max: 62.2 },
  healingBonus: { min: 5.4, max: 35.9 },
  dmgBonusPyro: { min: 7.0, max: 46.6 },
  dmgBonusHydro: { min: 7.0, max: 46.6 },
  dmgBonusCryo: { min: 7.0, max: 46.6 },
  dmgBonusElectro: { min: 7.0, max: 46.6 },
  dmgBonusAnemo: { min: 7.0, max: 46.6 },
  dmgBonusGeo: { min: 7.0, max: 46.6 },
  dmgBonusDendro: { min: 7.0, max: 46.6 },
  dmgBonusPhys: { min: 8.7, max: 58.3 },
};

/** Scaling multipliers for lower rarities relative to 5-star */
const RARITY_MAIN_STAT_MULTIPLIER: Record<number, number> = {
  1: 0.28,
  2: 0.42,
  3: 0.60,
  4: 0.78,
  5: 1.0,
};

/** Calculate main stat value given rarity, stat, and level */
export function getArtifactMainStatValue(rarity: number, stat: string, level: number): number {
  const maxLv = ARTIFACT_MAX_LEVEL_BY_RARITY[rarity] ?? 20;
  const clampedLv = Math.min(Math.max(0, level), maxLv);
  const base = MAIN_STAT_5STAR_BASE[stat] ?? { min: 5, max: 30 };
  const rarityMult = RARITY_MAIN_STAT_MULTIPLIER[rarity] ?? 1.0;

  const progress = clampedLv / 20;
  const val = (base.min + (base.max - base.min) * progress) * rarityMult;

  if (["hpFlat", "atkFlat", "defFlat", "em"].includes(stat)) {
    return Math.round(val);
  }
  return Number(val.toFixed(1));
}

/** 5-Star Substat Roll Tiers (Low, Mid, High) per Genshin Impact database */
export const SUBSTAT_ROLL_TIERS_5STAR: Record<string, { low: number; mid: number; high: number }> = {
  hpFlat: { low: 209, mid: 239, high: 299 },
  atkFlat: { low: 14, mid: 16, high: 19 },
  defFlat: { low: 16, mid: 19, high: 23 },
  hpPct: { low: 4.1, mid: 4.7, high: 5.8 },
  atkPct: { low: 4.1, mid: 4.7, high: 5.8 },
  defPct: { low: 5.1, mid: 5.8, high: 7.3 },
  er: { low: 4.5, mid: 5.2, high: 6.5 },
  em: { low: 16, mid: 19, high: 23 },
  critRate: { low: 2.7, mid: 3.1, high: 3.9 },
  critDmg: { low: 5.4, mid: 6.2, high: 7.8 },
};

/** Substat roll value by rarity and tier */
export function getSubstatRollValue(stat: string, rarity: number, tier: SubstatTier): number {
  const baseTiers = SUBSTAT_ROLL_TIERS_5STAR[stat] ?? { low: 1, mid: 2, high: 3 };
  const mult = RARITY_MAIN_STAT_MULTIPLIER[rarity] ?? 1.0;
  const raw = baseTiers[tier] * mult;

  if (["hpFlat", "atkFlat", "defFlat", "em"].includes(stat)) {
    return Math.round(raw);
  }
  return Number(raw.toFixed(1));
}

/** Human-readable stat labels */
export const STAT_LABELS: Record<string, string> = {
  hpFlat: "Flat HP",
  hpPct: "HP%",
  atkFlat: "Flat ATK",
  atkPct: "ATK%",
  defFlat: "Flat DEF",
  defPct: "DEF%",
  em: "Elemental Mastery",
  er: "Energy Recharge%",
  critRate: "CRIT Rate%",
  critDmg: "CRIT DMG%",
  healingBonus: "Healing Bonus%",
  dmgBonusPyro: "Pyro DMG Bonus%",
  dmgBonusHydro: "Hydro DMG Bonus%",
  dmgBonusCryo: "Cryo DMG Bonus%",
  dmgBonusElectro: "Electro DMG Bonus%",
  dmgBonusAnemo: "Anemo DMG Bonus%",
  dmgBonusGeo: "Geo DMG Bonus%",
  dmgBonusDendro: "Dendro DMG Bonus%",
  dmgBonusPhys: "Physical DMG Bonus%",
};
