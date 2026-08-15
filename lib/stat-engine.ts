/* Universal Character Stat Resolution Engine for Genshin Impact Showcase & Calculator */

import type { CharacterStats, StatBreakdown } from "./models";

export type { CharacterStats, StatBreakdown } from "./models";

export interface CharacterBaseData {
  id: string;
  name: string;
  weaponType: string;
  vision: string;
  rarity: number;
  baseHpLv1: number;
  baseHpLv90: number;
  baseAtkLv1: number;
  baseAtkLv90: number;
  baseDefLv1: number;
  baseDefLv90: number;
  ascensionStatName: string;
  ascensionStatValueMax: number; // Value at Lv90 (Ascension 6)
}

export interface Default1StarWeapon {
  id: string;
  name: string;
  weaponType: string;
  rarity: number;
  baseAtkLv1: number;
  baseAtkLv90: number;
}

/** Standard 1-Star Default Weapons matching each weapon type */
export const DEFAULT_1STAR_WEAPONS: Record<string, Default1StarWeapon> = {
  Sword: {
    id: "dull-blade",
    name: "Dull Blade",
    weaponType: "Sword",
    rarity: 1,
    baseAtkLv1: 23,
    baseAtkLv90: 185,
  },
  Claymore: {
    id: "waster-greatsword",
    name: "Waster Greatsword",
    weaponType: "Claymore",
    rarity: 1,
    baseAtkLv1: 23,
    baseAtkLv90: 185,
  },
  Polearm: {
    id: "beginners-protector",
    name: "Beginner's Protector",
    weaponType: "Polearm",
    rarity: 1,
    baseAtkLv1: 23,
    baseAtkLv90: 185,
  },
  Bow: {
    id: "hunters-bow",
    name: "Hunter's Bow",
    weaponType: "Bow",
    rarity: 1,
    baseAtkLv1: 23,
    baseAtkLv90: 185,
  },
  Catalyst: {
    id: "apprentices-notes",
    name: "Apprentice's Notes",
    weaponType: "Catalyst",
    rarity: 1,
    baseAtkLv1: 23,
    baseAtkLv90: 185,
  },
};

/** Known Character Baseline Data for common showcase characters */
export const CHARACTER_BASE_DATABASE: Record<string, CharacterBaseData> = {
  mavuika: {
    id: "mavuika",
    name: "Mavuika",
    weaponType: "Claymore",
    vision: "Pyro",
    rarity: 5,
    baseHpLv1: 1046,
    baseHpLv90: 12552,
    baseAtkLv1: 29.8,
    baseAtkLv90: 358.77,
    baseDefLv1: 65.9,
    baseDefLv90: 791.61,
    ascensionStatName: "critDmg",
    ascensionStatValueMax: 38.4,
  },
  citlali: {
    id: "citlali",
    name: "Citlali",
    weaponType: "Catalyst",
    vision: "Cryo",
    rarity: 5,
    baseHpLv1: 1082,
    baseHpLv90: 12988,
    baseAtkLv1: 26.3,
    baseAtkLv90: 316.53,
    baseDefLv1: 66.8,
    baseDefLv90: 802.77,
    ascensionStatName: "em",
    ascensionStatValueMax: 115.2,
  },
  xilonen: {
    id: "xilonen",
    name: "Xilonen",
    weaponType: "Sword",
    vision: "Geo",
    rarity: 5,
    baseHpLv1: 1039,
    baseHpLv90: 12470,
    baseAtkLv1: 18.2,
    baseAtkLv90: 219.00,
    baseDefLv1: 78.4,
    baseDefLv90: 941.60,
    ascensionStatName: "defPct",
    ascensionStatValueMax: 28.8,
  },
  bennett: {
    id: "bennett",
    name: "Bennett",
    weaponType: "Sword",
    vision: "Pyro",
    rarity: 4,
    baseHpLv1: 1039,
    baseHpLv90: 12397,
    baseAtkLv1: 16.1,
    baseAtkLv90: 191.16,
    baseDefLv1: 64.7,
    baseDefLv90: 771.24,
    ascensionStatName: "er",
    ascensionStatValueMax: 26.7,
  },
  "hu-tao": {
    id: "hu-tao",
    name: "Hu Tao",
    weaponType: "Polearm",
    vision: "Pyro",
    rarity: 5,
    baseHpLv1: 1241,
    baseHpLv90: 15552,
    baseAtkLv1: 8.29,
    baseAtkLv90: 106.43,
    baseDefLv1: 68.2,
    baseDefLv90: 876.15,
    ascensionStatName: "critDmg",
    ascensionStatValueMax: 38.4,
  },
  furina: {
    id: "furina",
    name: "Furina",
    weaponType: "Sword",
    vision: "Hydro",
    rarity: 5,
    baseHpLv1: 1192,
    baseHpLv90: 15307,
    baseAtkLv1: 19.0,
    baseAtkLv90: 243.68,
    baseDefLv1: 54.2,
    baseDefLv90: 696.34,
    ascensionStatName: "critRate",
    ascensionStatValueMax: 19.2,
  },
  neuvillette: {
    id: "neuvillette",
    name: "Neuvillette",
    weaponType: "Catalyst",
    vision: "Hydro",
    rarity: 5,
    baseHpLv1: 1144,
    baseHpLv90: 14695,
    baseAtkLv1: 16.2,
    baseAtkLv90: 207.72,
    baseDefLv1: 44.8,
    baseDefLv90: 575.60,
    ascensionStatName: "critDmg",
    ascensionStatValueMax: 38.4,
  },
  arlecchino: {
    id: "arlecchino",
    name: "Arlecchino",
    weaponType: "Polearm",
    vision: "Pyro",
    rarity: 5,
    baseHpLv1: 1020,
    baseHpLv90: 13103,
    baseAtkLv1: 26.6,
    baseAtkLv90: 342.36,
    baseDefLv1: 60.1,
    baseDefLv90: 764.90,
    ascensionStatName: "critDmg",
    ascensionStatValueMax: 38.4,
  },
  kazuha: {
    id: "kazuha",
    name: "Kaedehara Kazuha",
    weaponType: "Sword",
    vision: "Anemo",
    rarity: 5,
    baseHpLv1: 1039,
    baseHpLv90: 13348,
    baseAtkLv1: 23.1,
    baseAtkLv90: 296.97,
    baseDefLv1: 62.8,
    baseDefLv90: 806.65,
    ascensionStatName: "em",
    ascensionStatValueMax: 115.2,
  },
  raiden: {
    id: "raiden",
    name: "Raiden Shogun",
    weaponType: "Polearm",
    vision: "Electro",
    rarity: 5,
    baseHpLv1: 1005,
    baseHpLv90: 12907,
    baseAtkLv1: 26.3,
    baseAtkLv90: 337.38,
    baseDefLv1: 61.4,
    baseDefLv90: 789.25,
    ascensionStatName: "er",
    ascensionStatValueMax: 32.0,
  },
  xiangling: {
    id: "xiangling",
    name: "Xiangling",
    weaponType: "Polearm",
    vision: "Pyro",
    rarity: 4,
    baseHpLv1: 912,
    baseHpLv90: 10875,
    baseAtkLv1: 18.9,
    baseAtkLv90: 225.12,
    baseDefLv1: 56.1,
    baseDefLv90: 668.70,
    ascensionStatName: "em",
    ascensionStatValueMax: 96.0,
  },
  xingqiu: {
    id: "xingqiu",
    name: "Xingqiu",
    weaponType: "Sword",
    vision: "Hydro",
    rarity: 4,
    baseHpLv1: 857,
    baseHpLv90: 10222,
    baseAtkLv1: 16.9,
    baseAtkLv90: 202.14,
    baseDefLv1: 64.0,
    baseDefLv90: 758.40,
    ascensionStatName: "atkPct",
    ascensionStatValueMax: 24.0,
  },
  yelan: {
    id: "yelan",
    name: "Yelan",
    weaponType: "Bow",
    vision: "Hydro",
    rarity: 5,
    baseHpLv1: 1125,
    baseHpLv90: 14450,
    baseAtkLv1: 19.0,
    baseAtkLv90: 243.68,
    baseDefLv1: 42.6,
    baseDefLv90: 547.78,
    ascensionStatName: "critRate",
    ascensionStatValueMax: 19.2,
  },
  zhongli: {
    id: "zhongli",
    name: "Zhongli",
    weaponType: "Polearm",
    vision: "Geo",
    rarity: 5,
    baseHpLv1: 1144,
    baseHpLv90: 14695,
    baseAtkLv1: 19.6,
    baseAtkLv90: 251.24,
    baseDefLv1: 57.5,
    baseDefLv90: 737.80,
    ascensionStatName: "dmgBonusGeo",
    ascensionStatValueMax: 28.8,
  },
  nahida: {
    id: "nahida",
    name: "Nahida",
    weaponType: "Catalyst",
    vision: "Dendro",
    rarity: 5,
    baseHpLv1: 807,
    baseHpLv90: 10349,
    baseAtkLv1: 23.3,
    baseAtkLv90: 299.11,
    baseDefLv1: 49.0,
    baseDefLv90: 630.21,
    ascensionStatName: "em",
    ascensionStatValueMax: 115.2,
  },
  alhaitham: {
    id: "alhaitham",
    name: "Alhaitham",
    weaponType: "Sword",
    vision: "Dendro",
    rarity: 5,
    baseHpLv1: 1039,
    baseHpLv90: 13348,
    baseAtkLv1: 24.4,
    baseAtkLv90: 313.27,
    baseDefLv1: 60.9,
    baseDefLv90: 782.45,
    ascensionStatName: "dmgBonusDendro",
    ascensionStatValueMax: 28.8,
  },
  navia: {
    id: "navia",
    name: "Navia",
    weaponType: "Claymore",
    vision: "Geo",
    rarity: 5,
    baseHpLv1: 984,
    baseHpLv90: 12650,
    baseAtkLv1: 27.4,
    baseAtkLv90: 351.95,
    baseDefLv1: 61.7,
    baseDefLv90: 793.45,
    ascensionStatName: "critDmg",
    ascensionStatValueMax: 38.4,
  },
  clorinde: {
    id: "clorinde",
    name: "Clorinde",
    weaponType: "Sword",
    vision: "Electro",
    rarity: 5,
    baseHpLv1: 1009,
    baseHpLv90: 12956,
    baseAtkLv1: 26.2,
    baseAtkLv90: 337.00,
    baseDefLv1: 61.0,
    baseDefLv90: 784.00,
    ascensionStatName: "critRate",
    ascensionStatValueMax: 19.2,
  },
  diluc: {
    id: "diluc",
    name: "Diluc",
    weaponType: "Claymore",
    vision: "Pyro",
    rarity: 5,
    baseHpLv1: 1011,
    baseHpLv90: 12981,
    baseAtkLv1: 26.0,
    baseAtkLv90: 334.85,
    baseDefLv1: 61.0,
    baseDefLv90: 783.90,
    ascensionStatName: "critRate",
    ascensionStatValueMax: 19.2,
  },
};

/** Normalize stat names to canonical camelCase keys */
export function normalizeAscensionStatName(name: string | undefined): string {
  if (!name) return "";
  const lower = name.toLowerCase().trim();
  if (lower.includes("crit rate")) return "critRate";
  if (lower.includes("crit dmg") || lower.includes("crit damage")) return "critDmg";
  if (lower.includes("energy recharge") || lower === "er" || lower === "er%") return "er";
  if (lower.includes("elemental mastery") || lower === "em") return "em";
  if (lower.includes("healing bonus")) return "healingBonus";
  if (lower.includes("pyro")) return "dmgBonusPyro";
  if (lower.includes("hydro")) return "dmgBonusHydro";
  if (lower.includes("cryo")) return "dmgBonusCryo";
  if (lower.includes("electro")) return "dmgBonusElectro";
  if (lower.includes("anemo")) return "dmgBonusAnemo";
  if (lower.includes("geo")) return "dmgBonusGeo";
  if (lower.includes("dendro")) return "dmgBonusDendro";
  if (lower.includes("physical") || lower.includes("phys")) return "dmgBonusPhys";
  if (lower.includes("atk") || lower.includes("attack")) return "atkPct";
  if (lower.includes("def") || lower.includes("defense")) return "defPct";
  if (lower.includes("hp")) return "hpPct";
  return name;
}

/** Get default base data for any character name/id with fallback to provided stats */
export function getCharacterBaseData(
  charId: string,
  charName: string,
  weaponType: string,
  vision: string,
  providedStats?: { hp: number; atk: number; def: number; statName?: string; statValue?: number }
): CharacterBaseData {
  const key = (charId || charName || "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  if (CHARACTER_BASE_DATABASE[key]) {
    return CHARACTER_BASE_DATABASE[key];
  }

  // If live stats were provided from Lunaris/Genshin DB
  if (providedStats && (providedStats.hp > 0 || providedStats.atk > 0 || providedStats.def > 0)) {
    const hp90 = providedStats.hp || 12000;
    const atk90 = providedStats.atk || 300;
    const def90 = providedStats.def || 750;
    return {
      id: charId || key || "character",
      name: charName || "Character",
      weaponType: weaponType || "Sword",
      vision: vision || "Pyro",
      rarity: 5,
      baseHpLv1: Number((hp90 * 0.083).toFixed(1)),
      baseHpLv90: hp90,
      baseAtkLv1: Number((atk90 * 0.083).toFixed(1)),
      baseAtkLv90: atk90,
      baseDefLv1: Number((def90 * 0.083).toFixed(1)),
      baseDefLv90: def90,
      ascensionStatName: normalizeAscensionStatName(providedStats.statName) || "critDmg",
      ascensionStatValueMax: providedStats.statValue || 38.4,
    };
  }

  // Generic 5-star baseline
  return {
    id: charId || "generic",
    name: charName || "Character",
    weaponType: weaponType || "Sword",
    vision: vision || "Pyro",
    rarity: 5,
    baseHpLv1: 1000,
    baseHpLv90: 12000,
    baseAtkLv1: 25,
    baseAtkLv90: 320,
    baseDefLv1: 60,
    baseDefLv90: 750,
    ascensionStatName: "critDmg",
    ascensionStatValueMax: 38.4,
  };
}

export const MAX_CHARACTER_LEVEL = 100;
export const MAX_WEAPON_LEVEL = 90;

export interface MasterlessStellaFortunaCost {
  requiredFortuna: number;
  fromLevel: number;
  toLevel: number;
  label: string;
}

/** Calculate Masterless Stella Fortuna cost for leveling beyond Lv90 */
export function getMasterlessStellaFortunaCost(fromLevel: number, toLevel: number): MasterlessStellaFortunaCost {
  const from = Math.max(1, Math.min(100, Math.round(fromLevel || 90)));
  const to = Math.max(from, Math.min(100, Math.round(toLevel || 100)));
  let count = 0;
  if (from <= 90 && to > 90) {
    count += 1; // 90 -> 95
  }
  if (from <= 95 && to > 95) {
    count += 2; // 95 -> 100
  }
  return {
    requiredFortuna: count,
    fromLevel: from,
    toLevel: to,
    label: count > 0 ? `Masterless Stella Fortuna ×${count}` : "No Fortuna required",
  };
}

/**
 * In Genshin Impact, level breakpoints allow distinct ascension states (e.g. Lv 80 A5 vs Lv 80 A6).
 */
export function getMaxAscensionForLevel(level: number): number {
  if (level >= 80) return 6;
  if (level >= 70) return 5;
  if (level >= 60) return 4;
  if (level >= 50) return 3;
  if (level >= 40) return 2;
  if (level >= 20) return 1;
  return 0;
}

export function getMinAscensionForLevel(level: number): number {
  if (level > 80) return 6;
  if (level > 70) return 5;
  if (level > 60) return 4;
  if (level > 50) return 3;
  if (level > 40) return 2;
  if (level > 20) return 1;
  return 0;
}

export function getValidAscension(level: number, currentAscension?: number): number {
  const clampedLv = Math.min(Math.max(1, level), 100);
  const maxAsc = getMaxAscensionForLevel(clampedLv);
  const minAsc = getMinAscensionForLevel(clampedLv);
  if (currentAscension !== undefined && currentAscension >= minAsc && currentAscension <= maxAsc) {
    return currentAscension;
  }
  return maxAsc;
}

export function getMaxLevelForAscension(ascension: number, level = 90): number {
  if (ascension >= 6) {
    if (level > 95) return 100;
    if (level > 90) return 95;
    return 90;
  }
  const caps = [20, 40, 50, 60, 70, 80, 90];
  return caps[Math.min(6, Math.max(0, ascension))] ?? 90;
}

/** Interpolate base stat between Lv1 and Lv100 according to Level and Ascension */
export function interpolateCharacterBaseStats(
  baseData: CharacterBaseData,
  level: number,
  ascension?: number
): {
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  ascensionBonusStat: { name: string; value: number };
} {
  const clampedLv = Math.min(Math.max(1, level), 100);
  const asc = Math.min(Math.max(0, ascension !== undefined ? ascension : getValidAscension(clampedLv)), 6);
  const progress = (clampedLv - 1) / 89;

  let baseHp = baseData.baseHpLv1 + (baseData.baseHpLv90 - baseData.baseHpLv1) * progress;
  let baseAtk = baseData.baseAtkLv1 + (baseData.baseAtkLv90 - baseData.baseAtkLv1) * progress;
  let baseDef = baseData.baseDefLv1 + (baseData.baseDefLv90 - baseData.baseDefLv1) * progress;

  // Discrete Ascension tier jump at level breakpoints (e.g. Lv 80 A5 vs Lv 80 A6)
  if (clampedLv === 80 && asc === 5) {
    baseHp *= 0.945;
    baseAtk *= 0.945;
    baseDef *= 0.945;
  } else if (clampedLv === 70 && asc === 4) {
    baseHp *= 0.95;
    baseAtk *= 0.95;
    baseDef *= 0.95;
  } else if (clampedLv === 60 && asc === 3) {
    baseHp *= 0.955;
    baseAtk *= 0.955;
    baseDef *= 0.955;
  } else if (clampedLv === 50 && asc === 2) {
    baseHp *= 0.96;
    baseAtk *= 0.96;
    baseDef *= 0.96;
  } else if (clampedLv === 40 && asc === 1) {
    baseHp *= 0.965;
    baseAtk *= 0.965;
    baseDef *= 0.965;
  } else if (clampedLv === 20 && asc === 0) {
    baseHp *= 0.97;
    baseAtk *= 0.97;
    baseDef *= 0.97;
  }

  // Ascension bonus scales with ascension phase (0 to 6)
  // Ascension 2+: 25%, Ascension 3+: 50%, Ascension 4+: 75%, Ascension 5-6: 100%
  let ascRatio = 0;
  if (asc >= 5) ascRatio = 1.0;
  else if (asc === 4) ascRatio = 0.75;
  else if (asc === 3) ascRatio = 0.50;
  else if (asc === 2) ascRatio = 0.25;

  const ascValue = baseData.ascensionStatValueMax * ascRatio;

  return {
    baseHp: Number(baseHp.toFixed(2)),
    baseAtk: Number(baseAtk.toFixed(2)),
    baseDef: Number(baseDef.toFixed(2)),
    ascensionBonusStat: {
      name: baseData.ascensionStatName,
      value: Number(ascValue.toFixed(1)),
    },
  };
}

/** Get default 1-star weapon state for a given weapon type */
export function getDefault1StarWeaponState(weaponType: string) {
  const defaultWp = DEFAULT_1STAR_WEAPONS[weaponType] || DEFAULT_1STAR_WEAPONS.Sword;
  return {
    weaponId: defaultWp.id,
    weaponName: defaultWp.name,
    weaponType: defaultWp.weaponType,
    rarity: 1,
    level: 1,
    ascension: 0,
    baseAtk: defaultWp.baseAtkLv1,
    secondaryStat: "",
    secondaryValue: 0,
    refinement: 1,
    passiveEnabled: true,
    passiveName: "",
    passiveText: "",
  };
}

/** Calculate weapon Base ATK dynamically from level and ascension */
export function calculateWeaponBaseAtk(
  weaponType: string,
  rarity: number,
  level: number,
  baseAtkLv90?: number,
  ascension?: number
): number {
  const clampedLv = Math.min(Math.max(1, level), 100);
  const asc = Math.min(Math.max(0, ascension !== undefined ? ascension : getValidAscension(clampedLv)), 6);
  const defaultWp = DEFAULT_1STAR_WEAPONS[weaponType] || DEFAULT_1STAR_WEAPONS.Sword;

  if (rarity === 1) {
    const progress = (clampedLv - 1) / 89;
    return Number((defaultWp.baseAtkLv1 + (defaultWp.baseAtkLv90 - defaultWp.baseAtkLv1) * progress).toFixed(2));
  }

  const maxAtk = baseAtkLv90 || (rarity === 5 ? 608 : rarity === 4 ? 510 : 354);
  const minAtk = rarity === 5 ? 46 : rarity === 4 ? 41 : 39;
  const progress = (clampedLv - 1) / 89;
  let atk = minAtk + (maxAtk - minAtk) * progress;

  // Discrete ascension jump at breakpoints (e.g. Lv 80 A5 vs Lv 80 A6)
  if (clampedLv === 80 && asc === 5) {
    atk -= (rarity === 5 ? 31 : rarity === 4 ? 26 : 18);
  } else if (clampedLv === 70 && asc === 4) {
    atk -= (rarity === 5 ? 28 : rarity === 4 ? 23 : 16);
  } else if (clampedLv === 60 && asc === 3) {
    atk -= (rarity === 5 ? 24 : rarity === 4 ? 20 : 14);
  } else if (clampedLv === 50 && asc === 2) {
    atk -= (rarity === 5 ? 20 : rarity === 4 ? 17 : 12);
  } else if (clampedLv === 40 && asc === 1) {
    atk -= (rarity === 5 ? 16 : rarity === 4 ? 14 : 10);
  } else if (clampedLv === 20 && asc === 0) {
    atk -= (rarity === 5 ? 12 : rarity === 4 ? 10 : 8);
  }

  return Number(atk.toFixed(2));
}

/** Calculate weapon secondary stat dynamically from level */
export function calculateWeaponSecondaryStat(
  statName: string,
  valueAtLv90: number,
  level: number,
  ascension?: number
): number {
  if (!valueAtLv90 || valueAtLv90 <= 0) return 0;
  const clampedLv = Math.min(Math.max(1, level), 100);
  const factor = 0.25 + 0.75 * ((clampedLv - 1) / 89);
  return Number((valueAtLv90 * factor).toFixed(1));
}

/** Input parameters for Universal Character Stat Resolution */
export interface StatResolutionParams {
  charId: string;
  charName: string;
  weaponType: string;
  vision: string;
  level: number;
  ascension: number;

  weapon: {
    weaponId: string;
    weaponName: string;
    weaponType: string;
    rarity: number;
    level: number;
    ascension?: number;
    baseAtk: number;
    secondaryStat: string;
    secondaryValue: number;
    refinement: number;
    passiveEnabled: boolean;
  };

  artifacts: {
    mainStats: Record<string, number>;
    substats: Record<string, number>;
    setBonuses: { stat: string; value: number }[];
  };

  modifiers: {
    additionalStats: Partial<CharacterStats>;
    buffs: { stat: string; value: number; source: string }[];
    debuffs: { stat: string; value: number; source: string }[];
    food: Record<string, number>;
  };
}

export interface ResolvedCharacterStatResult {
  charBaseAtk: number;
  weaponBaseAtk: number;
  totalBaseAtk: number;
  charBaseHp: number;
  charBaseDef: number;
  resolvedStats: CharacterStats;
  beforeBuffs: CharacterStats;
  afterBuffs: CharacterStats;
  diff: Record<string, number>;
  statBreakdowns: Record<string, StatBreakdown>;
}

/** Resolve complete Character Stats and Source Breakdowns */
export function resolveCharacterStats(params: StatResolutionParams): ResolvedCharacterStatResult {
  const baseData = getCharacterBaseData(params.charId, params.charName, params.weaponType, params.vision);
  const baseCalculated = interpolateCharacterBaseStats(baseData, params.level, params.ascension);

  const charBaseAtk = baseCalculated.baseAtk;
  const weaponBaseAtk = calculateWeaponBaseAtk(
    params.weapon.weaponType || params.weaponType,
    params.weapon.rarity || 1,
    params.weapon.level || 1,
    params.weapon.baseAtk,
    params.weapon.ascension
  );

  const totalBaseAtk = Number((charBaseAtk + weaponBaseAtk).toFixed(2));
  const charBaseHp = baseCalculated.baseHp;
  const charBaseDef = baseCalculated.baseDef;

  // Initialize breakdown structures for tracking sources across all stats
  const statBreakdowns: Record<string, StatBreakdown> = {
    atk: { base: totalBaseAtk, sources: [{ name: "Character Base ATK", type: "character-base", value: charBaseAtk }, { name: "Weapon Base ATK", type: "weapon-base", value: weaponBaseAtk }], final: 0 },
    hp: { base: charBaseHp, sources: [{ name: "Character Base HP", type: "character-base", value: charBaseHp }], final: 0 },
    def: { base: charBaseDef, sources: [{ name: "Character Base DEF", type: "character-base", value: charBaseDef }], final: 0 },
    critRate: { base: 5.0, sources: [{ name: "Base CRIT Rate", type: "base", value: 5.0 }], final: 0 },
    critDmg: { base: 50.0, sources: [{ name: "Base CRIT DMG", type: "base", value: 50.0 }], final: 0 },
    er: { base: 100.0, sources: [{ name: "Base Energy Recharge", type: "base", value: 100.0 }], final: 0 },
    em: { base: 0, sources: [], final: 0 },
    dmgBonus: { base: 0, sources: [], final: 0 },
    dmgBonusPhys: { base: 0, sources: [], final: 0 },
    dmgBonusPyro: { base: 0, sources: [], final: 0 },
    dmgBonusHydro: { base: 0, sources: [], final: 0 },
    dmgBonusCryo: { base: 0, sources: [], final: 0 },
    dmgBonusElectro: { base: 0, sources: [], final: 0 },
    dmgBonusAnemo: { base: 0, sources: [], final: 0 },
    dmgBonusGeo: { base: 0, sources: [], final: 0 },
    dmgBonusDendro: { base: 0, sources: [], final: 0 },
    dmgBonusNa: { base: 0, sources: [], final: 0 },
    dmgBonusCa: { base: 0, sources: [], final: 0 },
    dmgBonusPlunge: { base: 0, sources: [], final: 0 },
    dmgBonusSkill: { base: 0, sources: [], final: 0 },
    dmgBonusBurst: { base: 0, sources: [], final: 0 },
    reactionBonus: { base: 0, sources: [], final: 0 },
    resShred: { base: 0, sources: [], final: 0 },
    resShredPhys: { base: 0, sources: [], final: 0 },
    defShred: { base: 0, sources: [], final: 0 },
    healingBonus: { base: 0, sources: [], final: 0 },
    shieldStrength: { base: 0, sources: [], final: 0 },
  };

  // Add Ascension stat if applicable
  if (baseCalculated.ascensionBonusStat.name && baseCalculated.ascensionBonusStat.value > 0) {
    const statName = baseCalculated.ascensionBonusStat.name;
    const val = baseCalculated.ascensionBonusStat.value;
    if (statBreakdowns[statName]) {
      statBreakdowns[statName].sources.push({ name: `Ascension Bonus (${baseData.name})`, type: "ascension", value: val });
    }
  }

  // Baseline accumulator (Equipment / Base only, before external buffs)
  let beforeAtkPct = 0;
  let beforeAtkFlat = 0;
  let beforeHpPct = 0;
  let beforeHpFlat = 0;
  let beforeDefPct = 0;
  let beforeDefFlat = 0;
  let beforeCritRate = 5.0;
  let beforeCritDmg = 50.0;
  let beforeEr = 100.0;
  let beforeEm = 0;

  const beforeDmgBonuses: Record<string, number> = {
    dmgBonus: 0,
    dmgBonusPhys: 0,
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
    healingBonus: 0,
    shieldStrength: 0,
  };

  if (baseCalculated.ascensionBonusStat.name === "critDmg") beforeCritDmg += baseCalculated.ascensionBonusStat.value;
  else if (baseCalculated.ascensionBonusStat.name === "critRate") beforeCritRate += baseCalculated.ascensionBonusStat.value;
  else if (baseCalculated.ascensionBonusStat.name === "er") beforeEr += baseCalculated.ascensionBonusStat.value;
  else if (baseCalculated.ascensionBonusStat.name === "em") beforeEm += baseCalculated.ascensionBonusStat.value;
  else if (baseCalculated.ascensionBonusStat.name === "atkPct") beforeAtkPct += baseCalculated.ascensionBonusStat.value;
  else if (baseCalculated.ascensionBonusStat.name === "hpPct") beforeHpPct += baseCalculated.ascensionBonusStat.value;
  else if (baseCalculated.ascensionBonusStat.name === "defPct") beforeDefPct += baseCalculated.ascensionBonusStat.value;
  else if (beforeDmgBonuses[baseCalculated.ascensionBonusStat.name] !== undefined) {
    beforeDmgBonuses[baseCalculated.ascensionBonusStat.name] += baseCalculated.ascensionBonusStat.value;
  }

  // 1. Weapon Secondary Stat (Applies to Base state, scales with weapon level)
  if (params.weapon.secondaryStat && params.weapon.secondaryValue > 0) {
    const sec = params.weapon.secondaryStat;
    const val = calculateWeaponSecondaryStat(
      sec,
      params.weapon.secondaryValue,
      params.weapon.level || 90,
      params.weapon.ascension
    );
    const wName = params.weapon.weaponName || "Weapon";
    if (sec === "atkPct") {
      beforeAtkPct += val;
      statBreakdowns.atk.sources.push({ name: `${wName} Secondary`, type: "weapon", value: val });
    } else if (sec === "hpPct") {
      beforeHpPct += val;
      statBreakdowns.hp.sources.push({ name: `${wName} Secondary`, type: "weapon", value: val });
    } else if (sec === "defPct") {
      beforeDefPct += val;
      statBreakdowns.def.sources.push({ name: `${wName} Secondary`, type: "weapon", value: val });
    } else if (sec === "critRate") {
      beforeCritRate += val;
      statBreakdowns.critRate.sources.push({ name: `${wName} Secondary`, type: "weapon", value: val });
    } else if (sec === "critDmg") {
      beforeCritDmg += val;
      statBreakdowns.critDmg.sources.push({ name: `${wName} Secondary`, type: "weapon", value: val });
    } else if (sec === "er") {
      beforeEr += val;
      statBreakdowns.er.sources.push({ name: `${wName} Secondary`, type: "weapon", value: val });
    } else if (sec === "em") {
      beforeEm += val;
      statBreakdowns.em.sources.push({ name: `${wName} Secondary`, type: "weapon", value: val });
    } else if (beforeDmgBonuses[sec] !== undefined) {
      beforeDmgBonuses[sec] += val;
      if (statBreakdowns[sec]) statBreakdowns[sec].sources.push({ name: `${wName} Secondary`, type: "weapon", value: val });
    }
  }

  // 2. Artifact Main & Substats (Applies to Base state)
  for (const [key, val] of Object.entries(params.artifacts.mainStats)) {
    if (val <= 0) continue;
    if (key === "atkFlat") { beforeAtkFlat += val; statBreakdowns.atk.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (key === "atkPct") { beforeAtkPct += val; statBreakdowns.atk.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (key === "hpFlat") { beforeHpFlat += val; statBreakdowns.hp.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (key === "hpPct") { beforeHpPct += val; statBreakdowns.hp.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (key === "defFlat") { beforeDefFlat += val; statBreakdowns.def.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (key === "defPct") { beforeDefPct += val; statBreakdowns.def.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (key === "critRate") { beforeCritRate += val; statBreakdowns.critRate.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (key === "critDmg") { beforeCritDmg += val; statBreakdowns.critDmg.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (key === "er") { beforeEr += val; statBreakdowns.er.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (key === "em") { beforeEm += val; statBreakdowns.em.sources.push({ name: "Artifact Main Stat", type: "artifact", value: val }); }
    else if (beforeDmgBonuses[key] !== undefined) {
      beforeDmgBonuses[key] += val;
      if (statBreakdowns[key]) statBreakdowns[key].sources.push({ name: "Artifact Main Stat", type: "artifact", value: val });
    }
  }

  for (const [key, val] of Object.entries(params.artifacts.substats)) {
    if (val <= 0) continue;
    if (key === "atkFlat") { beforeAtkFlat += val; statBreakdowns.atk.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (key === "atkPct") { beforeAtkPct += val; statBreakdowns.atk.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (key === "hpFlat") { beforeHpFlat += val; statBreakdowns.hp.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (key === "hpPct") { beforeHpPct += val; statBreakdowns.hp.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (key === "defFlat") { beforeDefFlat += val; statBreakdowns.def.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (key === "defPct") { beforeDefPct += val; statBreakdowns.def.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (key === "critRate") { beforeCritRate += val; statBreakdowns.critRate.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (key === "critDmg") { beforeCritDmg += val; statBreakdowns.critDmg.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (key === "er") { beforeEr += val; statBreakdowns.er.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (key === "em") { beforeEm += val; statBreakdowns.em.sources.push({ name: "Artifact Substats", type: "artifact", value: val }); }
    else if (beforeDmgBonuses[key] !== undefined) {
      beforeDmgBonuses[key] += val;
      if (statBreakdowns[key]) statBreakdowns[key].sources.push({ name: "Artifact Substats", type: "artifact", value: val });
    }
  }

  // Calculate Before Buffs state
  const beforeFinalAtk = Math.max(0, Math.round(totalBaseAtk * (1 + beforeAtkPct / 100) + beforeAtkFlat));
  const beforeFinalHp = Math.max(0, Math.round(charBaseHp * (1 + beforeHpPct / 100) + beforeHpFlat));
  const beforeFinalDef = Math.max(0, Math.round(charBaseDef * (1 + beforeDefPct / 100) + beforeDefFlat));

  const beforeBuffs: CharacterStats = {
    hp: beforeFinalHp,
    hpPct: Number(beforeHpPct.toFixed(1)),
    hpFlat: Math.round(beforeHpFlat),
    atk: beforeFinalAtk,
    atkPct: Number(beforeAtkPct.toFixed(1)),
    atkFlat: Math.round(beforeAtkFlat),
    def: beforeFinalDef,
    defPct: Number(beforeDefPct.toFixed(1)),
    defFlat: Math.round(beforeDefFlat),
    em: Math.round(beforeEm),
    er: Number(beforeEr.toFixed(1)),
    critRate: Number(beforeCritRate.toFixed(1)),
    critDmg: Number(beforeCritDmg.toFixed(1)),
    dmgBonus: beforeDmgBonuses.dmgBonus,
    dmgBonusPhys: beforeDmgBonuses.dmgBonusPhys,
    dmgBonusPyro: beforeDmgBonuses.dmgBonusPyro,
    dmgBonusHydro: beforeDmgBonuses.dmgBonusHydro,
    dmgBonusCryo: beforeDmgBonuses.dmgBonusCryo,
    dmgBonusElectro: beforeDmgBonuses.dmgBonusElectro,
    dmgBonusAnemo: beforeDmgBonuses.dmgBonusAnemo,
    dmgBonusGeo: beforeDmgBonuses.dmgBonusGeo,
    dmgBonusDendro: beforeDmgBonuses.dmgBonusDendro,
    dmgBonusNa: beforeDmgBonuses.dmgBonusNa,
    dmgBonusCa: beforeDmgBonuses.dmgBonusCa,
    dmgBonusPlunge: beforeDmgBonuses.dmgBonusPlunge,
    dmgBonusSkill: beforeDmgBonuses.dmgBonusSkill,
    dmgBonusBurst: beforeDmgBonuses.dmgBonusBurst,
    reactionBonus: beforeDmgBonuses.reactionBonus,
    resShred: beforeDmgBonuses.resShred,
    resShredPhys: beforeDmgBonuses.resShredPhys,
    defShred: beforeDmgBonuses.defShred,
    shieldStrength: beforeDmgBonuses.shieldStrength,
    healingBonus: beforeDmgBonuses.healingBonus,
    incomingHealing: 0,
  };

  // Now accumulate After Buffs state (includes set bonuses, buffs, food, custom modifiers, debuffs)
  let afterAtkPct = beforeAtkPct;
  let afterAtkFlat = beforeAtkFlat;
  let afterHpPct = beforeHpPct;
  let afterHpFlat = beforeHpFlat;
  let afterDefPct = beforeDefPct;
  let afterDefFlat = beforeDefFlat;
  let afterCritRate = beforeCritRate;
  let afterCritDmg = beforeCritDmg;
  let afterEr = beforeEr;
  let afterEm = beforeEm;
  const afterDmgBonuses = { ...beforeDmgBonuses };

  // Set Bonuses
  for (const set of params.artifacts.setBonuses || []) {
    if (!set.stat || set.value === 0) continue;
    const k = set.stat;
    const v = set.value;
    if (k === "atkFlat") { afterAtkFlat += v; statBreakdowns.atk.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (k === "atkPct") { afterAtkPct += v; statBreakdowns.atk.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (k === "hpFlat") { afterHpFlat += v; statBreakdowns.hp.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (k === "hpPct") { afterHpPct += v; statBreakdowns.hp.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (k === "defFlat") { afterDefFlat += v; statBreakdowns.def.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (k === "defPct") { afterDefPct += v; statBreakdowns.def.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (k === "critRate") { afterCritRate += v; statBreakdowns.critRate.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (k === "critDmg") { afterCritDmg += v; statBreakdowns.critDmg.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (k === "er") { afterEr += v; statBreakdowns.er.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (k === "em") { afterEm += v; statBreakdowns.em.sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v }); }
    else if (afterDmgBonuses[k] !== undefined) {
      afterDmgBonuses[k] += v;
      if (statBreakdowns[k]) statBreakdowns[k].sources.push({ name: "Artifact Set Bonus", type: "artifact_set", value: v });
    }
  }

  // User Additional Custom Modifiers (Additive)
  const add = params.modifiers.additionalStats as Record<string, number | undefined>;
  const customAtkFlat = (add.atkFlat ?? 0) + (add.atk ?? 0);
  if (customAtkFlat) { afterAtkFlat += customAtkFlat; statBreakdowns.atk.sources.push({ name: "User Custom Modifier", type: "custom", value: customAtkFlat }); }
  if (add.atkPct) { afterAtkPct += add.atkPct; statBreakdowns.atk.sources.push({ name: "User Custom Modifier", type: "custom", value: add.atkPct }); }

  const customHpFlat = (add.hpFlat ?? 0) + (add.hp ?? 0);
  if (customHpFlat) { afterHpFlat += customHpFlat; statBreakdowns.hp.sources.push({ name: "User Custom Modifier", type: "custom", value: customHpFlat }); }
  if (add.hpPct) { afterHpPct += add.hpPct; statBreakdowns.hp.sources.push({ name: "User Custom Modifier", type: "custom", value: add.hpPct }); }

  const customDefFlat = (add.defFlat ?? 0) + (add.def ?? 0);
  if (customDefFlat) { afterDefFlat += customDefFlat; statBreakdowns.def.sources.push({ name: "User Custom Modifier", type: "custom", value: customDefFlat }); }
  if (add.defPct) { afterDefPct += add.defPct; statBreakdowns.def.sources.push({ name: "User Custom Modifier", type: "custom", value: add.defPct }); }

  if (add.critRate) { afterCritRate += add.critRate; statBreakdowns.critRate.sources.push({ name: "User Custom Modifier", type: "custom", value: add.critRate }); }
  if (add.critDmg) { afterCritDmg += add.critDmg; statBreakdowns.critDmg.sources.push({ name: "User Custom Modifier", type: "custom", value: add.critDmg }); }
  if (add.er) { afterEr += add.er; statBreakdowns.er.sources.push({ name: "User Custom Modifier", type: "custom", value: add.er }); }
  if (add.em) { afterEm += add.em; statBreakdowns.em.sources.push({ name: "User Custom Modifier", type: "custom", value: add.em }); }
  if (add.dmgBonus) { afterDmgBonuses.dmgBonus += add.dmgBonus; statBreakdowns.dmgBonus.sources.push({ name: "User Custom Modifier", type: "custom", value: add.dmgBonus }); }
  if (add.dmgBonusPyro) { afterDmgBonuses.dmgBonusPyro += add.dmgBonusPyro; statBreakdowns.dmgBonusPyro.sources.push({ name: "User Custom Modifier", type: "custom", value: add.dmgBonusPyro }); }
  if (add.dmgBonusHydro) { afterDmgBonuses.dmgBonusHydro += add.dmgBonusHydro; statBreakdowns.dmgBonusHydro.sources.push({ name: "User Custom Modifier", type: "custom", value: add.dmgBonusHydro }); }
  if (add.dmgBonusCryo) { afterDmgBonuses.dmgBonusCryo += add.dmgBonusCryo; statBreakdowns.dmgBonusCryo.sources.push({ name: "User Custom Modifier", type: "custom", value: add.dmgBonusCryo }); }
  if (add.dmgBonusElectro) { afterDmgBonuses.dmgBonusElectro += add.dmgBonusElectro; statBreakdowns.dmgBonusElectro.sources.push({ name: "User Custom Modifier", type: "custom", value: add.dmgBonusElectro }); }
  if (add.dmgBonusAnemo) { afterDmgBonuses.dmgBonusAnemo += add.dmgBonusAnemo; statBreakdowns.dmgBonusAnemo.sources.push({ name: "User Custom Modifier", type: "custom", value: add.dmgBonusAnemo }); }
  if (add.dmgBonusGeo) { afterDmgBonuses.dmgBonusGeo += add.dmgBonusGeo; statBreakdowns.dmgBonusGeo.sources.push({ name: "User Custom Modifier", type: "custom", value: add.dmgBonusGeo }); }
  if (add.dmgBonusDendro) { afterDmgBonuses.dmgBonusDendro += add.dmgBonusDendro; statBreakdowns.dmgBonusDendro.sources.push({ name: "User Custom Modifier", type: "custom", value: add.dmgBonusDendro }); }
  if (add.dmgBonusPhys) { afterDmgBonuses.dmgBonusPhys += add.dmgBonusPhys; statBreakdowns.dmgBonusPhys.sources.push({ name: "User Custom Modifier", type: "custom", value: add.dmgBonusPhys }); }

  // External Support Buffs
  for (const b of params.modifiers.buffs) {
    if (!b.stat || b.value === 0) continue;
    const src = b.source || "Support Buff";
    if (b.stat === "atkFlat") { afterAtkFlat += b.value; statBreakdowns.atk.sources.push({ name: src, type: "support", value: b.value }); }
    else if (b.stat === "atkPct") { afterAtkPct += b.value; statBreakdowns.atk.sources.push({ name: src, type: "support", value: b.value }); }
    else if (b.stat === "hpFlat") { afterHpFlat += b.value; statBreakdowns.hp.sources.push({ name: src, type: "support", value: b.value }); }
    else if (b.stat === "hpPct") { afterHpPct += b.value; statBreakdowns.hp.sources.push({ name: src, type: "support", value: b.value }); }
    else if (b.stat === "defFlat") { afterDefFlat += b.value; statBreakdowns.def.sources.push({ name: src, type: "support", value: b.value }); }
    else if (b.stat === "defPct") { afterDefPct += b.value; statBreakdowns.def.sources.push({ name: src, type: "support", value: b.value }); }
    else if (b.stat === "critRate") { afterCritRate += b.value; statBreakdowns.critRate.sources.push({ name: src, type: "support", value: b.value }); }
    else if (b.stat === "critDmg") { afterCritDmg += b.value; statBreakdowns.critDmg.sources.push({ name: src, type: "support", value: b.value }); }
    else if (b.stat === "er") { afterEr += b.value; statBreakdowns.er.sources.push({ name: src, type: "support", value: b.value }); }
    else if (b.stat === "em") { afterEm += b.value; statBreakdowns.em.sources.push({ name: src, type: "support", value: b.value }); }
    else if (afterDmgBonuses[b.stat] !== undefined) {
      afterDmgBonuses[b.stat] += b.value;
      if (statBreakdowns[b.stat]) statBreakdowns[b.stat].sources.push({ name: src, type: "support", value: b.value });
    }
  }

  // Food & Potion Buffs
  for (const [k, v] of Object.entries(params.modifiers.food || {})) {
    if (!v) continue;
    if (k === "atkFlat") { afterAtkFlat += v; statBreakdowns.atk.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (k === "atkPct") { afterAtkPct += v; statBreakdowns.atk.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (k === "hpFlat") { afterHpFlat += v; statBreakdowns.hp.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (k === "hpPct") { afterHpPct += v; statBreakdowns.hp.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (k === "defFlat") { afterDefFlat += v; statBreakdowns.def.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (k === "defPct") { afterDefPct += v; statBreakdowns.def.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (k === "critRate") { afterCritRate += v; statBreakdowns.critRate.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (k === "critDmg") { afterCritDmg += v; statBreakdowns.critDmg.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (k === "er") { afterEr += v; statBreakdowns.er.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (k === "em") { afterEm += v; statBreakdowns.em.sources.push({ name: "Food Buff", type: "food", value: v }); }
    else if (afterDmgBonuses[k] !== undefined) {
      afterDmgBonuses[k] += v;
      if (statBreakdowns[k]) statBreakdowns[k].sources.push({ name: "Food / Potion", type: "food", value: v });
    }
  }

  // Debuffs (Subtractive)
  for (const d of params.modifiers.debuffs) {
    if (!d.stat || d.value === 0) continue;
    const v = Math.abs(d.value);
    const src = d.source || "Debuff";
    if (d.stat === "atkFlat") { afterAtkFlat -= v; statBreakdowns.atk.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (d.stat === "atkPct") { afterAtkPct -= v; statBreakdowns.atk.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (d.stat === "hpFlat") { afterHpFlat -= v; statBreakdowns.hp.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (d.stat === "hpPct") { afterHpPct -= v; statBreakdowns.hp.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (d.stat === "defFlat") { afterDefFlat -= v; statBreakdowns.def.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (d.stat === "defPct") { afterDefPct -= v; statBreakdowns.def.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (d.stat === "critRate") { afterCritRate -= v; statBreakdowns.critRate.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (d.stat === "critDmg") { afterCritDmg -= v; statBreakdowns.critDmg.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (d.stat === "er") { afterEr -= v; statBreakdowns.er.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (d.stat === "em") { afterEm -= v; statBreakdowns.em.sources.push({ name: src, type: "debuff", value: -v }); }
    else if (afterDmgBonuses[d.stat] !== undefined) {
      afterDmgBonuses[d.stat] -= v;
      if (statBreakdowns[d.stat]) statBreakdowns[d.stat].sources.push({ name: src, type: "debuff", value: -v });
    }
  }

  // 5. Calculate Final After Buffs Stats
  const afterFinalAtk = Math.max(0, Math.round(totalBaseAtk * (1 + afterAtkPct / 100) + afterAtkFlat));
  const afterFinalHp = Math.max(0, Math.round(charBaseHp * (1 + afterHpPct / 100) + afterHpFlat));
  const afterFinalDef = Math.max(0, Math.round(charBaseDef * (1 + afterDefPct / 100) + afterDefFlat));

  statBreakdowns.atk.final = afterFinalAtk;
  statBreakdowns.hp.final = afterFinalHp;
  statBreakdowns.def.final = afterFinalDef;
  statBreakdowns.critRate.final = Number(afterCritRate.toFixed(1));
  statBreakdowns.critDmg.final = Number(afterCritDmg.toFixed(1));
  statBreakdowns.er.final = Number(afterEr.toFixed(1));
  statBreakdowns.em.final = Math.round(afterEm);

  for (const [k, v] of Object.entries(afterDmgBonuses)) {
    if (statBreakdowns[k]) statBreakdowns[k].final = Number(v.toFixed(1));
  }

  const afterBuffs: CharacterStats = {
    hp: afterFinalHp,
    hpPct: Number(afterHpPct.toFixed(1)),
    hpFlat: Math.round(afterHpFlat),
    atk: afterFinalAtk,
    atkPct: Number(afterAtkPct.toFixed(1)),
    atkFlat: Math.round(afterAtkFlat),
    def: afterFinalDef,
    defPct: Number(afterDefPct.toFixed(1)),
    defFlat: Math.round(afterDefFlat),
    em: Math.round(afterEm),
    er: Number(afterEr.toFixed(1)),
    critRate: Number(afterCritRate.toFixed(1)),
    critDmg: Number(afterCritDmg.toFixed(1)),
    dmgBonus: afterDmgBonuses.dmgBonus,
    dmgBonusPhys: afterDmgBonuses.dmgBonusPhys,
    dmgBonusPyro: afterDmgBonuses.dmgBonusPyro,
    dmgBonusHydro: afterDmgBonuses.dmgBonusHydro,
    dmgBonusCryo: afterDmgBonuses.dmgBonusCryo,
    dmgBonusElectro: afterDmgBonuses.dmgBonusElectro,
    dmgBonusAnemo: afterDmgBonuses.dmgBonusAnemo,
    dmgBonusGeo: afterDmgBonuses.dmgBonusGeo,
    dmgBonusDendro: afterDmgBonuses.dmgBonusDendro,
    dmgBonusNa: afterDmgBonuses.dmgBonusNa,
    dmgBonusCa: afterDmgBonuses.dmgBonusCa,
    dmgBonusPlunge: afterDmgBonuses.dmgBonusPlunge,
    dmgBonusSkill: afterDmgBonuses.dmgBonusSkill,
    dmgBonusBurst: afterDmgBonuses.dmgBonusBurst,
    reactionBonus: afterDmgBonuses.reactionBonus,
    resShred: afterDmgBonuses.resShred,
    resShredPhys: afterDmgBonuses.resShredPhys,
    defShred: afterDmgBonuses.defShred,
    shieldStrength: afterDmgBonuses.shieldStrength,
    healingBonus: afterDmgBonuses.healingBonus,
    incomingHealing: 0,
  };

  // Calculate exact delta difference for each stat
  const diff: Record<string, number> = {
    hp: afterBuffs.hp - beforeBuffs.hp,
    atk: afterBuffs.atk - beforeBuffs.atk,
    def: afterBuffs.def - beforeBuffs.def,
    critRate: Number((afterBuffs.critRate - beforeBuffs.critRate).toFixed(1)),
    critDmg: Number((afterBuffs.critDmg - beforeBuffs.critDmg).toFixed(1)),
    er: Number((afterBuffs.er - beforeBuffs.er).toFixed(1)),
    em: afterBuffs.em - beforeBuffs.em,
    dmgBonus: Number((afterBuffs.dmgBonus - beforeBuffs.dmgBonus).toFixed(1)),
    dmgBonusPyro: Number((afterBuffs.dmgBonusPyro - beforeBuffs.dmgBonusPyro).toFixed(1)),
    dmgBonusHydro: Number((afterBuffs.dmgBonusHydro - beforeBuffs.dmgBonusHydro).toFixed(1)),
    dmgBonusCryo: Number((afterBuffs.dmgBonusCryo - beforeBuffs.dmgBonusCryo).toFixed(1)),
    dmgBonusElectro: Number((afterBuffs.dmgBonusElectro - beforeBuffs.dmgBonusElectro).toFixed(1)),
    dmgBonusAnemo: Number((afterBuffs.dmgBonusAnemo - beforeBuffs.dmgBonusAnemo).toFixed(1)),
    dmgBonusGeo: Number((afterBuffs.dmgBonusGeo - beforeBuffs.dmgBonusGeo).toFixed(1)),
    dmgBonusDendro: Number((afterBuffs.dmgBonusDendro - beforeBuffs.dmgBonusDendro).toFixed(1)),
    dmgBonusPhys: Number((afterBuffs.dmgBonusPhys - beforeBuffs.dmgBonusPhys).toFixed(1)),
    resShred: Number((afterBuffs.resShred - beforeBuffs.resShred).toFixed(1)),
    defShred: Number((afterBuffs.defShred - beforeBuffs.defShred).toFixed(1)),
    reactionBonus: Number((afterBuffs.reactionBonus - beforeBuffs.reactionBonus).toFixed(1)),
  };

  return {
    charBaseAtk,
    weaponBaseAtk,
    totalBaseAtk,
    charBaseHp,
    charBaseDef,
    resolvedStats: afterBuffs,
    beforeBuffs,
    afterBuffs,
    diff,
    statBreakdowns,
  };
}

/**
 * In Genshin Impact, Ascension gates the maximum base talent level:
 * - Lv 1 - 20 (Ascension 0): Max Base Talent Level = 1
 * - Lv 20 - 40 (Ascension 1): Max Base Talent Level = 1
 * - Lv 40 - 50 (Ascension 2): Max Base Talent Level = 2
 * - Lv 50 - 60 (Ascension 3): Max Base Talent Level = 4
 * - Lv 60 - 70 (Ascension 4): Max Base Talent Level = 6
 * - Lv 70 - 80 (Ascension 5): Max Base Talent Level = 8
 * - Lv 80 - 90 (Ascension 6): Max Base Talent Level = 10
 */
export function getBaseTalentLevelCap(charLv: number): number {
  if (charLv >= 80) return 10;
  if (charLv >= 70) return 8;
  if (charLv >= 60) return 6;
  if (charLv >= 50) return 4;
  if (charLv >= 40) return 2;
  return 1;
}

/**
 * Effective talent level cap including constellation bonuses (+3 to Skill/Burst)
 * and party modifiers (e.g. +1 to NA from Tartaglia).
 */
export function getEffectiveTalentLevelCap(
  charLv: number,
  constellationBonus: number = 0,
  partyBonus: number = 0
): number {
  return getBaseTalentLevelCap(charLv) + constellationBonus + partyBonus;
}

/**
 * Clamps a manual base talent level to the valid level cap for the character's level.
 */
export function clampBaseTalentLevel(level: number, charLv: number): number {
  const cap = getBaseTalentLevelCap(charLv);
  return Math.max(1, Math.min(cap, Math.round(level)));
}

