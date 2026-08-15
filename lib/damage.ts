/* Shared damage math for the Damage Lab.
 *
 * Formula references (verified against KQM Theorycrafting Library & Genshin Wiki):
 *  - DEF multiplier  = (charLv+100) / ((charLv+100) + (enemyLv+100) * (1 - DEF reduction))
 *  - RES multiplier  = 1 - RES          (0 <= RES < 0.75)
 *                    = 1 - RES/2        (RES < 0)
 *                    = 1 / (4*RES + 1)  (RES >= 0.75)
 *  - Amplifying EM bonus   = 2.78 * EM / (EM + 1400)
 *  - Transformative EM bns = 16 * EM / (EM + 2000)
 */

import type {
  ElementType,
  ReactionResult,
  ReactionScenario,
} from "@/lib/reactions";
import {
  computeReaction,
  NO_REACTION_RESULT,
} from "@/lib/reactions";

/* ---------------- Crit math (the simple part) ---------------- */

export type CritInput = {
  base: number; // non-crit (raw) damage of the hit
  cdmg: number; // Crit DMG %
  rate: number; // Crit Rate %
};

export type CritResult = {
  critHit: number;
  bonus: number;
  expected: number;
  ratio: number;
};

export function critMath({ base, cdmg, rate }: CritInput): CritResult {
  const b = Number.isFinite(base) && base > 0 ? base : 0;
  const c = Number.isFinite(cdmg) ? cdmg : 0;
  const r = Number.isFinite(rate) ? Math.min(100, Math.max(0, rate)) : 0;

  const critHit = b * (1 + c / 100);
  const expected = b * (1 + (c / 100) * (r / 100));
  return {
    critHit,
    bonus: critHit - b,
    expected,
    ratio: b === 0 ? 0 : critHit / b,
  };
}

/* ---------------- Enemy presets (DEF is level-derived, RES is flat) ---------------- */

export type EnemyPreset = {
  id: string;
  name: string;
  /** Elemental RES % applied to the hit's element. */
  res: number;
  /** Physical RES % (used when damage type is Physical). */
  resPhys: number;
  note?: string;
};

export const ENEMY_PRESETS: EnemyPreset[] = [
  { id: "normal", name: "Standard Enemy", res: 10, resPhys: 10, note: "Most mobs & bosses" },
  { id: "mitachurl", name: "Mitachurl", res: 10, resPhys: 30, note: "Higher Phys RES" },
  { id: "ruin", name: "Ruin Guard / Grader", res: 10, resPhys: 70, note: "Very high Phys RES" },
  { id: "lawachurl", name: "Lawachurl", res: 10, resPhys: 50, note: "+60% own element" },
  { id: "samachurl", name: "Samachurl", res: 10, resPhys: 10, note: "+40% own element" },
  { id: "slime", name: "Slime", res: 10, resPhys: 10, note: "Immune to own element" },
  { id: "whopperflower", name: "Whopperflower", res: 35, resPhys: 35, note: "+40% own element" },
  { id: "consecrated", name: "Consecrated Beast", res: 40, resPhys: 40, note: "+30% own element" },
  { id: "custom", name: "Custom", res: 10, resPhys: 10, note: "Set values yourself" },
];

/** Final RES after shredding (RES < 0 halves the shred). */
export function effectiveRes(baseRes: number, shred: number): number {
  return baseRes - shred;
}

/**
 * RES multiplier from the KQM/Genshin Wiki piecewise formula.
 * Accepts RES as a percentage (e.g. 10 = 10%) and converts internally.
 */
export function resMultiplier(resPct: number): number {
  const res = resPct / 100;
  if (res < 0) return 1 - res / 2;
  if (res >= 0.75) return 1 / (4 * res + 1);
  return 1 - res;
}

/** DEF multiplier. defShred is DEF reduction % (cap 90%). */
export function defMultiplier(
  charLv: number,
  enemyLv: number,
  defShred = 0
): number {
  const c = Number.isFinite(charLv) ? charLv : 90;
  const e = Number.isFinite(enemyLv) ? enemyLv : 90;
  const shred = Math.min(90, Math.max(0, defShred));
  const denom = c + 100 + (e + 100) * (1 - shred / 100);
  return (c + 100) / denom;
}

/* ---------------- Reactions ---------------- */

export type ReactionKind =
  | "vaporize"
  | "melt"
  | "vaporize-rev"
  | "melt-rev"
  | "overloaded"
  | "electrocharged"
  | "superconduct"
  | "swirl"
  | "bloom"
  | "hyperbloom"
  | "burgeon"
  | "shatter"
  | "aggravate"
  | "spread"
  | "burning"
  | "freeze"
  | "crystallize";

export type ReactionDef = {
  id: ReactionKind;
  name: string;
  group: "amplifying" | "transformative";
  /** Amplifying multiplier (2x forward / 1.5x reverse). */
  mult?: number;
  /** Transformative reaction coefficient. */
  coefficient?: number;
  desc: string;
};

export const REACTIONS: ReactionDef[] = [
  { id: "vaporize", name: "Vaporize (Pyro on Hydro)", group: "amplifying", mult: 2, desc: "Forward vaporize, 2×" },
  { id: "melt", name: "Melt (Pyro on Cryo)", group: "amplifying", mult: 2, desc: "Forward melt, 2×" },
  { id: "vaporize-rev", name: "Vaporize (Hydro on Pyro)", group: "amplifying", mult: 1.5, desc: "Reverse vaporize, 1.5×" },
  { id: "melt-rev", name: "Melt (Cryo on Pyro)", group: "amplifying", mult: 1.5, desc: "Reverse melt, 1.5×" },
  { id: "overloaded", name: "Overloaded", group: "transformative", coefficient: 2, desc: "Pyro + Electro" },
  { id: "electrocharged", name: "Electro-Charged", group: "transformative", coefficient: 1.2, desc: "Hydro + Electro (per tick)" },
  { id: "superconduct", name: "Superconduct", group: "transformative", coefficient: 1, desc: "Cryo + Electro" },
  { id: "swirl", name: "Swirl", group: "transformative", coefficient: 0.6, desc: "Anemo + element" },
  { id: "bloom", name: "Bloom", group: "transformative", coefficient: 1, desc: "Dendro + Hydro" },
  { id: "hyperbloom", name: "Hyperbloom", group: "transformative", coefficient: 3, desc: "Bloom + Electro" },
  { id: "burgeon", name: "Burgeon", group: "transformative", coefficient: 3, desc: "Bloom + Pyro" },
  { id: "shatter", name: "Shatter", group: "transformative", coefficient: 1.5, desc: "Frozen + heavy hit" },
  { id: "aggravate", name: "Aggravate", group: "transformative", coefficient: 1, desc: "Quicken + Electro (flat)" },
  { id: "spread", name: "Spread", group: "transformative", coefficient: 1, desc: "Quicken + Dendro (flat)" },
  { id: "burning", name: "Burning", group: "transformative", coefficient: 0.25, desc: "Dendro + Pyro (per tick)" },
  { id: "freeze", name: "Freeze", group: "transformative", coefficient: 0, desc: "Cryo + Hydro — no direct DMG" },
  { id: "crystallize", name: "Crystallize", group: "transformative", coefficient: 0, desc: "Geo + element — generates shard" },
];

export function amplifyingEmBonus(em: number): number {
  return (2.78 * em) / (em + 1400);
}

export function transformativeEmBonus(em: number): number {
  return (16 * em) / (em + 2000);
}

/**
 * Level-based base damage for transformative reactions.
 * Exact values from the Genshin Wiki "Level-Based Base Damage" table.
 */
export const TRANSFORM_BASE: Record<number, number> = {
  1: 15.36,
  10: 20.36,
  20: 42.36,
  30: 83.36,
  40: 127.65,
  50: 211.78,
  60: 327.88,
  70: 483.39,
  80: 681.71,
  90: 1446.85,
};

export function transformBase(level: number): number {
  return TRANSFORM_BASE[level] ?? TRANSFORM_BASE[90];
}

/**
 * Determine available reactions based on team element composition.
 * Returns reactions that are possible given the elements present in the team.
 */
export function getAvailableReactions(teamElements: string[]): ReactionDef[] {
  const elements = new Set(teamElements.map((e) => e.toLowerCase()));
  const available: ReactionDef[] = [];

  // Amplifying reactions
  if (elements.has("pyro") && elements.has("hydro")) {
    available.push(REACTIONS.find((r) => r.id === "vaporize")!);
    available.push(REACTIONS.find((r) => r.id === "vaporize-rev")!);
  }
  if (elements.has("pyro") && elements.has("cryo")) {
    available.push(REACTIONS.find((r) => r.id === "melt")!);
    available.push(REACTIONS.find((r) => r.id === "melt-rev")!);
  }

  // Transformative reactions
  if (elements.has("pyro") && elements.has("electro")) {
    available.push(REACTIONS.find((r) => r.id === "overloaded")!);
  }
  if (elements.has("hydro") && elements.has("electro")) {
    available.push(REACTIONS.find((r) => r.id === "electrocharged")!);
  }
  if (elements.has("cryo") && elements.has("electro")) {
    available.push(REACTIONS.find((r) => r.id === "superconduct")!);
  }
  if (elements.has("anemo")) {
    available.push(REACTIONS.find((r) => r.id === "swirl")!);
  }
  if (elements.has("dendro") && elements.has("hydro")) {
    available.push(REACTIONS.find((r) => r.id === "bloom")!);
  }
  if (elements.has("dendro") && elements.has("electro")) {
    available.push(REACTIONS.find((r) => r.id === "aggravate")!);
  }
  if (elements.has("dendro") && elements.has("pyro")) {
    available.push(REACTIONS.find((r) => r.id === "burning")!);
  }
  if (elements.has("cryo") && elements.has("hydro")) {
    available.push(REACTIONS.find((r) => r.id === "freeze")!);
  }
  if (elements.has("geo")) {
    available.push(REACTIONS.find((r) => r.id === "crystallize")!);
  }

  return available;
}

/**
 * Amplifying reaction damage: the triggering hit (post DEF/RES) is multiplied
 * by the reaction multiplier and the EM bonus.
 */
export function amplifyingDamage(
  baseHit: number,
  mult: number,
  em: number
): number {
  return baseHit * mult * (1 + amplifyingEmBonus(em));
}

/**
 * Transformative reaction damage: level-based base × reaction coefficient
 * × (1 + EM bonus), then reduced by the target's RES.
 */
export function transformativeDamage(
  level: number,
  coefficient: number,
  em: number,
  res: number
): number {
  return (
    transformBase(level) *
    coefficient *
    (1 + transformativeEmBonus(em)) *
    resMultiplier(res)
  );
}

/* ---------------- Crit ratio optimizer ---------------- */

export type RatioResult = {
  rate: number;
  cdmg: number;
  expected: number;
  mult: number;
};

/**
 * Given a fixed "crit value" budget (in substat points, roughly CR% + CD%/2),
 * find the CR/CD split that maximizes expected damage. Optimal is 1:2.
 */
export function optimizeCritRatio(critValue: number): RatioResult {
  const cv = Math.max(0, critValue);
  // budget = rate + cdmg/2  (in %) => allocate so rate*2 = cdmg
  const rate = cv / 2;
  const cdmg = cv;
  const expected = 1 + (rate / 100) * (cdmg / 100);
  return {
    rate,
    cdmg,
    expected,
    mult: expected,
  };
}

/** Expected multiplier for an arbitrary CR/CD pair (for comparison). */
export function critMult(rate: number, cdmg: number): number {
  return 1 + (rate / 100) * (cdmg / 100);
}

/* ---------------- Formatting ---------------- */

export function formatNum(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/* ---------------- Showcase bosses (verified RES) ----------------
 *
 *  Tenebrous Papilla   RES 10% all · −50% when Void Ward broken (Stygian.moe)
 *  Foliar-Swift Wayob  RES 10% all, Dendro 50% · arena buff +120% DMG
 *  Ichcahuipilli's Aegis = Foliar-Swift Wayob Local Legend (RES same) ·
 *      exile curse +60% DMG per Nightsoul Warrior killed, up to 15 = +900%
 *  Shouki no Kami      P1 Elec 50%/10% · P2 Elec 90%/30% · shield Elec 290%/230% ·
 *      stunned Elec −80%/−140%  (Genshin Wiki / Hu Tao bot)
 */

export type ShowcaseBossState = {
  id: string;
  name: string;
  /** Elemental RES % for the chosen hit element. */
  res: number;
  /** Physical RES %. */
  resPhys: number;
  /** Enemy level for DEF calc. */
  level: number;
  /** Flat DMG% bonus from this state (arena/curse). */
  dmgBonus?: number;
  note?: string;
};

/** Per-element RES % map — the "real enemy" model with distinct resistances. */
export type ElementalResMap = {
  pyro: number;
  hydro: number;
  cryo: number;
  electro: number;
  anemo: number;
  geo: number;
  dendro: number;
};

/**
 * Full enemy combat state: level (DEF), per-element RES, physical RES, HP
 * pool and the current elemental aura / status. When provided to
 * showcaseDamage this supersedes the boss preset's flat `res`/`resPhys`.
 */
export type EnemyState = {
  level: number;
  res: ElementalResMap;
  resPhys: number;
  currentHp: number;
  maxHp: number;
  aura: AuraType;
  /** Reaction-derived status on the enemy. */
  status: "none" | "frozen" | "quicken";
};

export const DEFAULT_ENEMY_RES: ElementalResMap = {
  pyro: 10,
  hydro: 10,
  cryo: 10,
  electro: 10,
  anemo: 10,
  geo: 10,
  dendro: 10,
};

export type AuraType = "none" | "pyro" | "hydro" | "cryo" | "electro" | "dendro" | "quicken" | "frozen";

export const AURA_ELEMENTS: AuraType[] = ["none", "pyro", "hydro", "cryo", "electro", "dendro"];
export type { AuraType as ElementalAura };

export type ShowcaseBoss = {
  id: string;
  name: string;
  label: string;
  /** Monster-icon filename from genshin-db (UI_MonsterIcon_*). */
  iconFile: string;
  /** Emoji glyph so players recognize the boss at a glance. */
  icon: string;
  states: ShowcaseBossState[];
  /** Per-stack DMG% mechanic (e.g. Aegis exile curse). */
  stacks?: { label: string; per: number; max: number };
  /** World boss — co-op raises its HP pool. Regular enemies (hilichurl, slime…) cannot be co-oped. */
  coop?: boolean;
};

/** Real boss art served from the same CDN the database uses. */
export const bossIconUrl = (iconFile: string) =>
  `https://gi.yatta.moe/assets/UI/monster/${iconFile}.png`;

export const SHOWCASE_BOSSES: ShowcaseBoss[] = [
  {
    id: "ichcahuipilli",
    name: "Ichcahuipilli's Aegis",
    label: "Local Legend · Natlan",
    iconFile: "UI_MonsterIcon_Wayob_Hookwalker",
    icon: "🛡️",
    states: [
      {
        id: "aegis",
        name: "Foliar-Swift Wayob",
        res: 10,
        resPhys: 10,
        level: 100,
        note: "RES 10% all · Dendro 50% — nuke after the exile curse",
      },
    ],
    stacks: { label: "Exile Curse", per: 60, max: 15 },
  },
  {
    id: "tenebrous-papilla",
    name: "Tenebrous Papilla",
    label: "World Boss · Natlan",
    iconFile: "UI_MonsterIcon_TheAbyss_Dendrite",
    icon: "🌑",
    states: [
      {
        id: "papilla-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all elements",
      },
      {
        id: "papilla-weakened",
        name: "Weakened",
        res: -50,
        resPhys: -50,
        level: 90,
        dmgBonus: 0,
        note: "Void Ward broken → RES −50%",
      },
    ],
  },
  {
    id: "foliar-wayob",
    name: "Foliar-Swift Wayob",
    label: "World Boss · Natlan",
    iconFile: "UI_MonsterIcon_Wayob_Hookwalker",
    icon: "🍃",
    states: [
      {
        id: "wayob-normal",
        name: "No Arena Buff",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all · Dendro 50%",
      },
      {
        id: "wayob-arena",
        name: "Arena Buff",
        res: 10,
        resPhys: 10,
        level: 90,
        dmgBonus: 120,
        note: "Arena buff +120% DMG (+60% Nightsoul)",
      },
    ],
  },
  {
    id: "shouki",
    name: "Shouki no Kami",
    label: "Weekly Boss · Scaramouche",
    iconFile: "UI_MonsterIcon_Nada",
    icon: "🤖",
    states: [
      {
        id: "shouki-p1",
        name: "Phase 1",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES Electro 50% · others 10%",
      },
      {
        id: "shouki-p2",
        name: "Phase 2",
        res: 30,
        resPhys: 30,
        level: 90,
        note: "RES Electro 90% · others 30%",
      },
      {
        id: "shouki-shield",
        name: "Shield",
        res: 230,
        resPhys: 230,
        level: 90,
        note: "Shield RES Electro 290% · others 230%",
      },
      {
        id: "shouki-stunned",
        name: "Stunned",
        res: -140,
        resPhys: -140,
        level: 90,
        note: "Stunned RES Electro −80% · others −140% — nuke window",
      },
    ],
  },
  {
    id: "stormterror",
    name: "Stormterror (Dvalin)",
    label: "Weekly Boss · Mondstadt",
    iconFile: "UI_MonsterIcon_Dvalin",
    icon: "🐉",
    states: [
      {
        id: "dvalin-platform",
        name: "Claw Platform",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all — hit during the downed window",
      },
      {
        id: "dvalin-stunned",
        name: "Downed",
        res: -50,
        resPhys: -50,
        level: 90,
        note: "Downed on the platform → RES −50%",
      },
    ],
  },
  {
    id: "golden-wolflord",
    name: "Golden Wolflord",
    label: "World Boss · Inazuma",
    iconFile: "UI_MonsterIcon_Hound_Planelurker",
    icon: "🐺",
    states: [
      {
        id: "wolflord-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all",
      },
      {
        id: "wolflord-stunned",
        name: "Stunned (Rifthound Skulls)",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "Breaks totems → lower RES (Geo-centric)",
      },
    ],
  },
  {
    id: "oceanid",
    name: "Oceanid",
    label: "World Boss · Liyue",
    iconFile: "UI_MonsterIcon_Oceanid",
    icon: "🌊",
    states: [
      {
        id: "oceanid-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all · Hydro immune mimics",
      },
    ],
  },
  {
    id: "signora",
    name: "La Signora",
    label: "Weekly Boss · Crimson Witch",
    iconFile: "UI_MonsterIcon_LaSignora",
    icon: "❄️",
    states: [
      {
        id: "signora-cryo",
        name: "Phase 1 (Cryo)",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all · Cryo shield",
      },
      {
        id: "signora-fire",
        name: "Phase 2 (Fire)",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all · Pyro armor",
      },
    ],
  },
  {
    id: "terrorshroom",
    name: "Jadeplume Terrorshroom",
    label: "World Boss · Sumeru",
    iconFile: "UI_MonsterIcon_Fungus_Raptor",
    icon: "🍄",
    states: [
      {
        id: "shroom-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all · Dendro 50%",
      },
      {
        id: "shroom-activated",
        name: "Activated",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "Enraged → +DEF, higher dmg",
      },
    ],
  },
  {
    id: "thunder-manifestation",
    name: "Thunder Manifestation",
    label: "World Boss · Inazuma",
    iconFile: "UI_MonsterIcon_Raijin",
    icon: "⚡",
    states: [
      {
        id: "raijin-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES Electro 100% (immune) · others 10%",
      },
    ],
  },
  {
    id: "wenut",
    name: "Setekh Wenut",
    label: "World Boss · Sumeru",
    iconFile: "UI_MonsterIcon_Sandworm",
    icon: "🐍",
    states: [
      {
        id: "wenut-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all · Anemo 50%",
      },
    ],
  },
  {
    id: "aeonblight-drake",
    name: "Aeonblight Drake",
    label: "World Boss · Sumeru",
    iconFile: "UI_MonsterIcon_Gargoyle_Fafnir",
    icon: "🤖",
    states: [
      {
        id: "drake-normal",
        name: "Normal",
        res: 10,
        resPhys: 70,
        level: 90,
        note: "RES Phys 70% · element 10% (core broken)",
      },
      {
        id: "drake-downed",
        name: "Core Down",
        res: -50,
        resPhys: -50,
        level: 90,
        note: "Weak spot broken → RES −50%",
      },
    ],
  },
  {
    id: "emperor-fire",
    name: "Emperor of Fire and Iron",
    label: "World Boss · Natlan",
    iconFile: "UI_MonsterIcon_HermitCrab_Primo",
    icon: "🦀",
    states: [
      {
        id: "emperor-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 100,
        note: "RES 10% all · Pyro 70% (armor on)",
      },
      {
        id: "emperor-break",
        name: "Armor Broken",
        res: -40,
        resPhys: -40,
        level: 100,
        note: "Coral shield broken → RES −40%",
      },
    ],
  },
  {
    id: "icewind-suite",
    name: "Icewind Suite",
    label: "World Boss · Fontaine",
    iconFile: "UI_MonsterIcon_MachinaIustitia_Nutcracker",
    icon: "🎭",
    states: [
      {
        id: "suite-normal",
        name: "Coppelia / Coppelius",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all · Cryo/Anemo variants",
      },
    ],
  },
  {
    id: "consecrated-serpent",
    name: "Consecrated Flying Serpent",
    label: "World Boss · Sumeru",
    iconFile: "UI_MonsterIcon_Chrysopelea_Sacred_Wind",
    icon: "🐍",
    states: [
      {
        id: "serpent-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all",
      },
    ],
  },
  {
    id: "primal-construct",
    name: "Primal Construct: Reshaper",
    label: "World Boss · Sumeru",
    iconFile: "UI_MonsterIcon_Monolith_Ordinator",
    icon: "🗿",
    states: [
      {
        id: "construct-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all",
      },
    ],
  },
  {
    id: "legatus-golem",
    name: "Legatus Golem",
    label: "World Boss · Fontaine",
    iconFile: "UI_MonsterIcon_Golem_Centaur",
    icon: "🗿",
    states: [
      {
        id: "golem-shield",
        name: "Geo Ward",
        res: 70,
        resPhys: 70,
        level: 90,
        note: "Geo shield (+60% RES to all DMG; base 10% → 70%) — break with Claymore / Geo / blunt",
      },
      {
        id: "golem-broken",
        name: "Ward Broken",
        res: -70,
        resPhys: -70,
        level: 90,
        note: "Paralyzed ~12s → RES −80% (base 10% → −70%) — nuke window",
      },
    ],
  },
  {
    id: "yumkasaurus",
    name: "Yumkasaurus",
    label: "Local Legend · Natlan",
    iconFile: "UI_MonsterIcon_Natsaurus_Hookwalker_Normal",
    icon: "🦎",
    states: [
      {
        id: "yumka-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 100,
        note: "RES 10% all · Nightsoul elite",
      },
    ],
  },
  /* ---- ordinary enemies (not bosses) ---- */
  {
    id: "maguu-kenki",
    name: "Maguu Kenki",
    label: "Elite · Inazuma",
    iconFile: "UI_MonsterIcon_Samurai_Ningyo",
    icon: "🎭",
    states: [
      {
        id: "kenki-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all",
      },
    ],
  },
  {
    id: "ruin-guard",
    name: "Ruin Guard",
    label: "Elite · Ruin Machine",
    iconFile: "UI_MonsterIcon_Defender_Noner_01",
    icon: "🤖",
    coop: false,
    states: [
      {
        id: "ruin-guard-normal",
        name: "Normal",
        res: 10,
        resPhys: 70,
        level: 90,
        note: "RES 10% elemental · 70% Physical",
      },
    ],
  },
  {
    id: "ruin-grader",
    name: "Ruin Grader",
    label: "Elite · Ruin Machine",
    iconFile: "UI_MonsterIcon_Konungmathr",
    icon: "🛡️",
    coop: false,
    states: [
      {
        id: "ruin-grader-normal",
        name: "Normal",
        res: 10,
        resPhys: 70,
        level: 90,
        note: "RES 10% elemental · 70% Physical",
      },
    ],
  },
  {
    id: "mob-samachurl",
    name: "Samachurl",
    label: "Hilichurl · Elemental",
    iconFile: "UI_MonsterIcon_Shaman_Water_01",
    icon: "🪄",
    coop: false,
    states: [
      {
        id: "samachurl-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% · +40% own element",
      },
    ],
  },
  {
    id: "mob-mitachurl",
    name: "Mitachurl",
    label: "Hilichurl · Shield",
    iconFile: "UI_MonsterIcon_Brute_None_01",
    icon: "🪓",
    coop: false,
    states: [
      {
        id: "mitachurl-normal",
        name: "Normal",
        res: 10,
        resPhys: 30,
        level: 90,
        note: "RES 10% elemental · 30% Physical",
      },
    ],
  },
  {
    id: "consecrated-scorpion",
    name: "Consecrated Scorpion",
    label: "Elite · Sumeru",
    iconFile: "UI_MonsterIcon_Scorpion_Sacred_Electric",
    icon: "🦂",
    coop: false,
    states: [
      {
        id: "consecrated-normal",
        name: "Normal",
        res: 40,
        resPhys: 40,
        level: 90,
        note: "RES 40% · +30% own element",
      },
    ],
  },
  {
    id: "abyss-herald",
    name: "Abyss Herald",
    label: "Elite · Abyss",
    iconFile: "UI_MonsterIcon_Invoker_Herald_Water_01",
    icon: "🌋",
    coop: false,
    states: [
      {
        id: "abyss-herald-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 100,
        note: "RES 10% · +30% own element",
      },
    ],
  },
  {
    id: "eremite",
    name: "Eremite Galehunter",
    label: "Elite · Sumeru",
    iconFile: "UI_MonsterIcon_Eremite_Female_Standard_Longbow",
    icon: "🪶",
    coop: false,
    states: [
      {
        id: "eremite-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all",
      },
    ],
  },
  {
    id: "slime-basic",
    name: "Slime",
    label: "Mob · Elemental",
    iconFile: "UI_MonsterIcon_Slime_Fire_02",
    icon: "🟢",
    coop: false,
    states: [
      {
        id: "slime-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% · immune to own element",
      },
    ],
  },
  {
    id: "hilichurl",
    name: "Hilichurl",
    label: "Mob · Common",
    iconFile: "UI_MonsterIcon_Hili_None_01",
    icon: "🦹",
    coop: false,
    states: [
      {
        id: "hilichurl-normal",
        name: "Normal",
        res: 10,
        resPhys: 10,
        level: 90,
        note: "RES 10% all",
      },
    ],
  },
];

/* ---------------- Showcase buffs (from Bilibili/TikTok/HoYoLAB) ---------------- */

/** In-game food categories — Recovery, Attack, Adventure, Defense, Potion. */
/** In-game food function — offensive/defensive/stamina/elemental/cold buffs,
    plus the standalone Recovery and Revival consumables. Potions are their
    own group. Category is a mechanic, never a stat. */
export type FoodCat =
  | "offensive"
  | "defensive"
  | "stamina"
  | "elemental"
  | "cold"
  | "recovery"
  | "revival"
  | "potion";

export type BuffDef = {
  id: string;
  name: string;
  group: "food" | "team";
  desc: string;
  /** In-game food category, for grouping in the picker (foods only). */
  cat?: FoodCat;
  /** Food/icon image URL (auto-synced foods only). */
  icon?: string;
  atkFlat?: number;
  atkPct?: number;
  dmgBonus?: number;
  /** Physical-only DMG bonus (foods like Vessie Chicken). */
  dmgBonusPhys?: number;
  resShred?: number;
  resShredPhys?: number;
  critRate?: number;
  critDmg?: number;
  em?: number;
  /** Energy Recharge %. */
  er?: number;
  /** DEF reduction % (Lisa A4, Ayaka C4, etc). */
  defShred?: number;
  /** % Reaction DMG bonus (transformative/bloom family). */
  reactionBonus?: number;
  /** Food DEF% (category filler — does not raise the hit). */
  defPct?: number;
  /** Food Max HP% (category filler — does not raise the hit). */
  hpPct?: number;
  /** Flat DEF buffs (Husk stacks etc.). */
  defFlat?: number;
  /** Flat Max HP buffs. */
  hpFlat?: number;
};

export const FOOD_BUFFS: BuffDef[] = [
  {
    id: "adeptus",
    name: "Adeptus' Temptation",
    group: "food",
    desc: "+372 ATK, +12% Crit Rate",
    atkFlat: 372,
    critRate: 12,
  },
  {
    id: "no-tomorrow",
    name: "No Tomorrow / Mondstadt Special",
    group: "food",
    desc: "+20% Crit Rate, +20% Crit DMG",
    critRate: 20,
    critDmg: 20,
  },
  {
    id: "potion",
    name: "Elemental Potion",
    group: "food",
    desc: "+25% elemental DMG",
    dmgBonus: 25,
  },
  {
    id: "escoffier-dish",
    name: "Gateau Debord: Magnifique (Escoffier)",
    group: "food",
    desc: "+384 ATK, +14% Crit Rate (Escoffier special dish)",
    atkFlat: 384,
    critRate: 14,
  },
];

export const TEAM_BUFFS: BuffDef[] = [
  {
    id: "bennett",
    name: "Bennett",
    group: "team",
    desc: "+~1000 flat ATK (Lv90 C1 burst)",
    atkFlat: 1000,
  },
  {
    id: "mona",
    name: "Mona (Omen)",
    group: "team",
    desc: "+60% DMG Bonus",
    dmgBonus: 60,
  },
  {
    id: "zhongli",
    name: "Zhongli (Shield)",
    group: "team",
    desc: "−20% all RES",
    resShred: 20,
    resShredPhys: 20,
  },
  {
    id: "kazuha",
    name: "Kazuha (A4)",
    group: "team",
    desc: "~+40% DMG at 1000 EM",
    dmgBonus: 40,
  },
  {
    id: "sucrose-ttds",
    name: "Sucrose + TTDS",
    group: "team",
    desc: "+48% ATK, +~200 EM",
    atkPct: 48,
  },
  {
    id: "vv",
    name: "Viridescent Venerer",
    group: "team",
    desc: "−40% RES to swirled element",
    resShred: 40,
  },
  {
    id: "noblesse",
    name: "Noblesse Oblige",
    group: "team",
    desc: "+20% ATK",
    atkPct: 20,
  },
  {
    id: "tenacity",
    name: "Tenacity of Millelith",
    group: "team",
    desc: "+20% ATK",
    atkPct: 20,
  },
  {
    id: "scroll",
    name: "Scroll of Cinder City",
    group: "team",
    desc: "+40% elemental DMG",
    dmgBonus: 40,
  },
  {
    id: "espresso",
    name: "Escoffier",
    group: "team",
    desc: "−55% Hydro/Cryo RES (A4, 4 allies)",
    resShred: 55,
  },
  {
    id: "espresso-c1",
    name: "Escoffier C1",
    group: "team",
    desc: "+60% Cryo CRIT DMG (4 Hydro/Cryo allies)",
    critDmg: 60,
  },
  {
    id: "pyro-reso",
    name: "Pyro Resonance",
    group: "team",
    desc: "+25% ATK",
    atkPct: 25,
  },
  {
    id: "cryo-reso",
    name: "Cryo Resonance",
    group: "team",
    desc: "+15% Crit Rate",
    critRate: 15,
  },
  {
    id: "mika-c6",
    name: "Mika C6",
    group: "team",
    desc: "+60% Crit DMG (Physical)",
    critDmg: 60,
  },
  {
    id: "sara-c6",
    name: "Sara C6",
    group: "team",
    desc: "+60% Crit DMG (Electro)",
    critDmg: 60,
  },
];

export const ALL_BUFFS: BuffDef[] = [...FOOD_BUFFS, ...TEAM_BUFFS];

export type AggregatedBuffs = {
  atkFlat: number;
  atkPct: number;
  /** % DEF buffs (Husk, Yunjin C2, food) — used by DEF-scaling DPS. */
  defPct: number;
  defFlat: number;
  /** % Max-HP buffs (Hydro resonance, foods) — used by HP-scaling DPS. */
  hpPct: number;
  hpFlat: number;
  dmgBonus: number;
  dmgBonusPhys: number;
  /** Per-element DMG% (custom buffs like Pyro DMG%). Only the DPS element applies. */
  dmgBonusPyro: number;
  dmgBonusHydro: number;
  dmgBonusCryo: number;
  dmgBonusElectro: number;
  dmgBonusAnemo: number;
  dmgBonusGeo: number;
  dmgBonusDendro: number;
  resShred: number;
  resShredPhys: number;
  critRate: number;
  critDmg: number;
  em: number;
  er: number;
  defShred: number;
  /** % Reaction DMG bonus (transformative/bloom family — e.g. Flower of Paradise Lost). */
  reactionBonus: number;
};

function zeroBuffs(): AggregatedBuffs {
  return {
    atkFlat: 0,
    atkPct: 0,
    defPct: 0,
    defFlat: 0,
    hpPct: 0,
    hpFlat: 0,
    dmgBonus: 0,
    dmgBonusPhys: 0,
    dmgBonusPyro: 0,
    dmgBonusHydro: 0,
    dmgBonusCryo: 0,
    dmgBonusElectro: 0,
    dmgBonusAnemo: 0,
    dmgBonusGeo: 0,
    dmgBonusDendro: 0,
    resShred: 0,
    resShredPhys: 0,
    critRate: 0,
    critDmg: 0,
    em: 0,
    er: 0,
    defShred: 0,
    reactionBonus: 0,
  };
}

export function aggregateBuffs(activeIds: string[]): AggregatedBuffs {
  const out = zeroBuffs();
  for (const id of activeIds) {
    const b = ALL_BUFFS.find((x) => x.id === id);
    if (!b) continue;
    out.atkFlat += b.atkFlat ?? 0;
    out.atkPct += b.atkPct ?? 0;
    out.defPct += b.defPct ?? 0;
    out.defFlat += b.defFlat ?? 0;
    out.hpPct += b.hpPct ?? 0;
    out.hpFlat += b.hpFlat ?? 0;
    out.dmgBonus += b.dmgBonus ?? 0;
    out.dmgBonusPhys += b.dmgBonusPhys ?? 0;
    out.resShred += b.resShred ?? 0;
    out.resShredPhys += b.resShredPhys ?? 0;
    out.critRate += b.critRate ?? 0;
    out.critDmg += b.critDmg ?? 0;
    out.em += b.em ?? 0;
    out.er += b.er ?? 0;
    out.defShred += b.defShred ?? 0;
    out.reactionBonus += b.reactionBonus ?? 0;
  }
  return out;
}
export function aggregateBuffsFromDefs(defs: BuffDef[]): AggregatedBuffs {
  const out = zeroBuffs();
  for (const b of defs) {
    out.atkFlat += b.atkFlat ?? 0;
    out.atkPct += b.atkPct ?? 0;
    out.defPct += b.defPct ?? 0;
    out.defFlat += b.defFlat ?? 0;
    out.hpPct += b.hpPct ?? 0;
    out.hpFlat += b.hpFlat ?? 0;
    out.dmgBonus += b.dmgBonus ?? 0;
    out.dmgBonusPhys += b.dmgBonusPhys ?? 0;
    out.resShred += b.resShred ?? 0;
    out.resShredPhys += b.resShredPhys ?? 0;
    out.critRate += b.critRate ?? 0;
    out.critDmg += b.critDmg ?? 0;
    out.em += b.em ?? 0;
    out.er += b.er ?? 0;
    out.defShred += b.defShred ?? 0;
    out.reactionBonus += b.reactionBonus ?? 0;
  }
  return out;
}

/* ---------------- Showcase per-source (Ult / Skill / NA) ----------------
 *
 * A showcase reports each damaging source separately instead of one flat
 * "DPS": the Ult hit, the Skill hit and the Normal/Charged hit all share the
 * same buff stack but differ in talent multiplier. The user picks which source
 * is the baseline ("patokan") driving the headline Crit / Non-Crit / Avg boxes.
 */

/**
 * Arbitrary source key — every talent param gets its own row (e.g. the 6th NA
 * hit, the skill's proc hit, a passive damage proc). No longer limited to the
 * old na/skill/burst trio.
 */
export type DamageSourceKey = string;

/** Clean raw param tokens like {param1:F1P} so descriptions are clean */
export function cleanParamPlaceholders(text: string): string {
  if (!text) return "";
  return text.replace(/\{param\d+:[^}]+\}/gi, (match) => {
    return "";
  }).replace(/\s{2,}/g, " ").trim();
}

export type DamageSource = {
  key: DamageSourceKey;
  /** Combat key in the talent DB (combat1 = NA, combat2 = skill, combat3 = burst). */
  sourceKey: "combat1" | "combat2" | "combat3";
  /** Group label for grouping in the UI: Normal / Skill / Burst / Const / Passive. */
  group: "na" | "skill" | "burst" | "const" | "passive";
  label: string;
  /** Human-readable parent skill name (e.g. "Invitation to a Beheading"). */
  skillName?: string;
  /** Talent multiplier % — user-owned base scaling. */
  mult: number;
  /** Additional Fighting Spirit scaling % per point (e.g. 2.88% at Lv10, 3.4% at Lv13) */
  fightingSpiritScaling?: number;
  enabled: boolean;
  /** How many hits this source deals in one cast (default 1). */
  hits?: number;
  /** Per-hit multipliers % — when present, overrides `mult` (which stays as
      the first-hit / baseline value) and `hits` becomes mults.length. Lets
      e.g. Mavuika's NA 1/2/3/4/5 hits each carry their own %. */
  mults?: number[];
};

export type PerSourceHit = {
  /** Effective multiplier % of this individual hit. */
  mult: number;
  /** Base talent multiplier % before Fighting Spirit or other dynamic scaling */
  baseMult?: number;
  /** Dynamic Fighting Spirit multiplier bonus % */
  fightingSpiritBonus?: number;
  /** Raw talent damage (ATK × mult) before DEF/RES. */
  talentHit: number;
  nonCrit: number;
  critHit: number;
  expected: number;
};

export type PerSourceResult = {
  key: DamageSourceKey;
  label: string;
  mult: number;
  baseMult?: number;
  fightingSpiritBonus?: number;
  enabled: boolean;
  hits: number;
  /** Multiplier of each hit — differs from `mult` when per-hit %s are set. */
  mults: number[];
  perHit: PerSourceHit[];
  talentHit: number;
  nonCrit: number;
  critHit: number;
  expected: number;
  /** Full-cast totals = sum over all hits. */
  talentHitTotal: number;
  nonCritTotal: number;
  critHitTotal: number;
  expectedTotal: number;
};

/** Co-op raises the boss's HP pool (DEF is level-only and unchanged). */
export const COOP_HP_MULT: Record<number, number> = {
  2: 2.0,
  3: 2.35,
  4: 2.85,
};

/** Enemy overtune options — world level → enemy level → DEF multiplier. */
export const WORLD_LEVELS: { label: string; lv: number; hint: string }[] = [
  { label: "Auto (boss)", lv: 0, hint: "Uses the boss preset level" },
  { label: "WL 5 · Lv 60", lv: 60, hint: "AR 35-39" },
  { label: "WL 6 · Lv 70", lv: 70, hint: "AR 40" },
  { label: "WL 7 · Lv 80", lv: 80, hint: "AR 45-49" },
  { label: "WL 8 · Lv 90", lv: 90, hint: "AR 50+" },
  { label: "Lv 100", lv: 100, hint: "Natlan local legend" },
  { label: "Lv 103", lv: 103, hint: "Abyss 12 / high-FL fights" },
  { label: "Lv 110", lv: 110, hint: "Overtuned local legends" },
];

export type ShowcaseInput = {
  baseAtk: number;
  /** Which DPS stat drives talent multipliers: atk / def / hp / em. */
  scaleStat?: "atk" | "def" | "hp" | "em";
  talentMult?: number;
  /** Mavuika Fighting Spirit (0..200) */
  fightingSpirit?: number;
  critRate: number;
  critDmg: number;
  charLv: number;
  state?: ShowcaseBossState;
  /** Exile curse stacks (Ichcahuipilli) — adds stacks × stackPer DMG%. */
  stacks?: number;
  /** DMG% per curse stack (from the boss's stacks.per). */
  stackPer?: number;
  activeBuffIds?: string[];
  /** Pre-aggregated buffs (team builder). Overrides activeBuffIds. */
  buffs?: AggregatedBuffs;
  dmgType?: "elemental" | "physical";
  /** DPS element (Pyro/Hydro/...) — picks which elemental DMG% buff applies. */
  element?: string;
  defShred?: number;
  /** Extra manual stats across any category (multi-stat custom editor). */
  customStats?: Partial<AggregatedBuffs>;
  /** Amplifying reaction: multiplier (2/1.5) + EM. Legacy path. */
  reaction?: { mult: number; em: number };
  /** Real enemy combat state (per-element RES, HP, aura). Supersedes
      state.res / resPhys / level. */
  enemyState?: EnemyState;
  /** Shorthand enemy aura for boss presets (no per-element RES override). */
  aura?: AuraType;
  /** Full reaction scenario — trigger character, EM and level. */
  reactionScenario?: ReactionScenario;
  /** Per-source multipliers (Ult / Skill / NA). Falls back to talentMult. */
  sources?: DamageSource[];
  /** Which source drives the headline numbers ("patokan"). */
  baseline?: DamageSourceKey;
  /** Enemy level override (world level) — overrides state.level for DEF. */
  enemyLv?: number;
  /** Co-op player count (2-4) — scales the boss HP pool only. */
  coopPlayers?: number;
};

export type DamageEvent = {
  sourceCharacter: string;
  sourceTalent: string;
  damageType: "elemental" | "physical";
  element: string;
  scalingStat: "atk" | "def" | "hp" | "em" | "mixed";
  scalingValue: number;
  talentMultiplier: number;
  baseTalentMultiplier?: number;
  fightingSpirit?: number;
  fightingSpiritBonus?: number;
  flatDamage: number;
  damageBonus: number;
  exileCurseStacks?: number;
  exileCurseDmgBonus?: number;
  totalDmgBonusPercent?: number;
  critRate: number;
  critDamage: number;
  reaction: string;
  reactionMultiplier: number;
  reactionBonus: number;
  enemyLevel: number;
  enemyDefense: number;
  enemyDefenseReduction: number;
  enemyResistance: number;
  enemyResistanceReduction: number;
  damageTakenModifiers: number;
  conditionalModifiers: number;
  nonCrit: number;
  critHit: number;
  expected: number;
  diagnosticReason?: string;
};

export type BuffProvenanceItem = {
  id?: string;
  name: string;
  source: string;
  value: string;
  active: boolean;
  reason: string;
};

export type ShowcaseResult = {
  isCalculable?: boolean;
  totalAtk: number;
  baseAtk: number;
  flatAtk: number;
  atkPct: number;
  /** Total of the chosen scaling stat (ATK/DEF/HP/EM) after % and flat buffs. */
  totalStat: number;
  /** Which stat scaled the talent hits. */
  scaleStat: "atk" | "def" | "hp" | "em";
  talentHit: number;
  dmgBonusTotal: number;
  defMult: number;
  resMult: number;
  effRes: number;
  nonCrit: number;
  critHit: number;
  expected: number;
  totalResShred: number;
  /** Total Crit DMG% including buffs. */
  cdmgTotal: number;
  /** Total Crit Rate% including buffs. */
  rateTotal: number;
  /** Baseline source key driving the headline boxes. */
  baselineKey: DamageSourceKey;
  /** Per-source nuke columns. */
  perSource: PerSourceResult[];
  /** Enemy level actually used for DEF. */
  enemyLv: number;
  /** Co-op HP multiplier (1 when solo). */
  coopHpMult: number;
  /** Resolved reaction breakdown (amplifying/additive/transformative). */
  reaction: ReactionResult;
  /** Per-element RES of the enemy (from enemyState, else all equal). */
  enemyRes: ElementalResMap;
  /** Structured DamageEvent for deep inspection and validation */
  damageEvent?: DamageEvent;
  /** Calculation diagnostic if expected damage is 0 */
  diagnosticReason?: string;
  /** Active buffs contributing to this calculation */
  activeBuffsList?: BuffProvenanceItem[];
  /** Inactive buffs in this team configuration with reason */
  inactiveBuffsList?: BuffProvenanceItem[];
};

export function showcaseDamage(input: ShowcaseInput): ShowcaseResult {
  const scale = input.scaleStat ?? "atk";
  if (!input.element && (!input.sources || input.sources.length === 0) && (input.baseAtk === 0 || !input.baseAtk)) {
    return {
      isCalculable: false,
      totalAtk: 0,
      baseAtk: 0,
      flatAtk: 0,
      atkPct: 0,
      totalStat: 0,
      scaleStat: scale,
      talentHit: 0,
      dmgBonusTotal: 0,
      defMult: 0,
      resMult: 0,
      effRes: 0,
      nonCrit: 0,
      critHit: 0,
      expected: 0,
      totalResShred: 0,
      cdmgTotal: 0,
      rateTotal: 0,
      baselineKey: "burst",
      perSource: [],
      enemyLv: 0,
      coopHpMult: 1,
      reaction: NO_REACTION_RESULT,
      enemyRes: DEFAULT_ENEMY_RES,
      damageEvent: undefined,
      diagnosticReason: "No Main DPS character selected.",
    };
  }
  const base = input.buffs ?? aggregateBuffs(input.activeBuffIds ?? []);
  const cs = input.customStats ?? {};
  const b: AggregatedBuffs = {
    atkFlat: (base.atkFlat ?? 0) + (cs.atkFlat ?? 0),
    atkPct: (base.atkPct ?? 0) + (cs.atkPct ?? 0),
    defPct: (base.defPct ?? 0) + (cs.defPct ?? 0),
    defFlat: (base.defFlat ?? 0) + (cs.defFlat ?? 0),
    hpPct: (base.hpPct ?? 0) + (cs.hpPct ?? 0),
    hpFlat: (base.hpFlat ?? 0) + (cs.hpFlat ?? 0),
    dmgBonus: (base.dmgBonus ?? 0) + (cs.dmgBonus ?? 0),
    dmgBonusPhys: (base.dmgBonusPhys ?? 0) + (cs.dmgBonusPhys ?? 0),
    dmgBonusPyro: (base.dmgBonusPyro ?? 0) + (cs.dmgBonusPyro ?? 0),
    dmgBonusHydro: (base.dmgBonusHydro ?? 0) + (cs.dmgBonusHydro ?? 0),
    dmgBonusCryo: (base.dmgBonusCryo ?? 0) + (cs.dmgBonusCryo ?? 0),
    dmgBonusElectro: (base.dmgBonusElectro ?? 0) + (cs.dmgBonusElectro ?? 0),
    dmgBonusAnemo: (base.dmgBonusAnemo ?? 0) + (cs.dmgBonusAnemo ?? 0),
    dmgBonusGeo: (base.dmgBonusGeo ?? 0) + (cs.dmgBonusGeo ?? 0),
    dmgBonusDendro: (base.dmgBonusDendro ?? 0) + (cs.dmgBonusDendro ?? 0),
    resShred: (base.resShred ?? 0) + (cs.resShred ?? 0),
    resShredPhys: (base.resShredPhys ?? 0) + (cs.resShredPhys ?? 0),
    critRate: (base.critRate ?? 0) + (cs.critRate ?? 0),
    critDmg: (base.critDmg ?? 0) + (cs.critDmg ?? 0),
    em: (base.em ?? 0) + (cs.em ?? 0),
    er: (base.er ?? 0) + (cs.er ?? 0),
    defShred: (base.defShred ?? 0) + (cs.defShred ?? 0),
    reactionBonus: (base.reactionBonus ?? 0) + (cs.reactionBonus ?? 0),
  };
  const baseAtk = Math.max(0, Number.isFinite(input.baseAtk) ? input.baseAtk : 0);
  const talentMult = Math.max(0, Number.isFinite(input.talentMult ?? 0) ? (input.talentMult ?? 0) : 0);
  const stackPer = Math.max(0, Number.isFinite(input.stackPer ?? 0) ? (input.stackPer ?? 0) : 0);
  const exileCurseStacks = Math.max(0, Math.min(input.stacks ?? 0, 15));
  const exileCurseDmgBonus = exileCurseStacks * stackPer;
  const fightingSpirit = Math.max(0, Math.min(input.fightingSpirit ?? 0, 200));

  const totalAtk = baseAtk * (1 + b.atkPct / 100) + b.atkFlat;
  /* Which of the DPS's stats drives talent multipliers. ATK is the default;
     DEF / HP / EM characters (Noelle, Zhongli, Hu Tao…) pick their stat. */
  const scaling = {
    atk: { base: baseAtk, pct: b.atkPct, flat: b.atkFlat },
    def: { base: baseAtk, pct: b.defPct, flat: b.defFlat },
    hp: { base: baseAtk, pct: b.hpPct, flat: b.hpFlat },
    em: { base: baseAtk, pct: 0, flat: 0 },
  }[scale];
  const totalStat = scaling.base * (1 + scaling.pct / 100) + scaling.flat;

  // Exile Curse is strictly an enemy combat state modifier entering Total DMG Bonus
  const stateDmg = (input.state?.dmgBonus ?? 0) + exileCurseDmgBonus;

  /* Only the DPS's own element benefits from per-element DMG% buffs. */
  const isPhysical = input.dmgType === "physical";
  const elemBonus =
    !isPhysical && input.element
      ? {
          Pyro: b.dmgBonusPyro,
          Hydro: b.dmgBonusHydro,
          Cryo: b.dmgBonusCryo,
          Electro: b.dmgBonusElectro,
          Anemo: b.dmgBonusAnemo,
          Geo: b.dmgBonusGeo,
          Dendro: b.dmgBonusDendro,
        }[input.element] ?? 0
      : 0;

  const dmgBonusTotal =
    100 +
    (isPhysical ? b.dmgBonusPhys : b.dmgBonus + elemBonus) +
    stateDmg;

  const defShred = Math.max(
    0,
    Math.min(90, (input.defShred ?? 0) + (b.defShred ?? 0))
  );
  const enemyLv =
    input.enemyLv && input.enemyLv > 0
      ? input.enemyLv
      : input.enemyState?.level ?? input.state?.level ?? 100;
  const defMult = defMultiplier(input.charLv, enemyLv, defShred);

  /* enemy RES — real per-element map (enemyState) or the boss preset's flat res */
  const fallbackRes = input.state?.res ?? 10;
  const enemyRes: ElementalResMap = input.enemyState
    ? { ...DEFAULT_ENEMY_RES, ...input.enemyState.res }
    : {
        pyro: fallbackRes,
        hydro: fallbackRes,
        cryo: fallbackRes,
        electro: fallbackRes,
        anemo: fallbackRes,
        geo: fallbackRes,
        dendro: fallbackRes,
      };
  const dmgElem = (input.element ?? "").toLowerCase() as keyof ElementalResMap;
  const baseRes =
    input.dmgType === "physical"
      ? input.enemyState?.resPhys ?? input.state?.resPhys ?? 10
      : input.enemyState
        ? enemyRes[dmgElem] ?? enemyRes.pyro
        : fallbackRes;
  const totalResShred = input.dmgType === "physical"
    ? b.resShredPhys
    : b.resShred;
  const effRes = effectiveRes(baseRes, totalResShred);
  const resMult = resMultiplier(effRes);

  /* reaction RES lookup — element-aware so transformative/bloom damage hits
     the enemy's RES for the reaction's own element. */
  const resForElement = (el: ElementType): number => {
    const base =
      el === "physical"
        ? input.enemyState?.resPhys ?? input.state?.resPhys ?? 10
        : input.enemyState
          ? enemyRes[el as keyof ElementalResMap] ?? enemyRes.pyro
          : fallbackRes;
    const shred = el === "physical" ? b.resShredPhys : b.resShred;
    return resMultiplier(effectiveRes(base, shred));
  };

  /* resolve the reaction scenario into concrete damage numbers */
  const react: ReactionResult = input.reactionScenario
    ? computeReaction(input.reactionScenario, {
        baseHit: 0,
        dmgBonusTotal,
        defMult,
        reactionBonus: b.reactionBonus,
        resForElement,
      })
    : input.reaction
      ? (() => {
          const em2 = (input.reaction!.em ?? 0) + (b.em ?? 0);
          const emB = amplifyingEmBonus(em2);
          return {
            id: "amplifying",
            name: "Amplifying",
            category: "amplifying" as const,
            desc: "Legacy amplifying reaction",
            mult: input.reaction!.mult * (1 + emB),
            emBonus: 1 + emB,
            em: em2,
            level: 90,
            flatBonus: 0,
            separateDamage: 0,
            reactionDmgBonus: b.reactionBonus,
            formula: `× ${(input.reaction!.mult * (1 + emB)).toFixed(3)}`,
          };
        })()
      : NO_REACTION_RESULT;

  const cdmgTotal = input.critDmg + b.critDmg;
  const rateTotal = Math.min(100, input.critRate + b.critRate);

  /* per-source: shared multiplier applied to each source's talent hit
     (amplifying reactions fold their multiplier in here) */
  const perMult = (dmgBonusTotal / 100) * defMult * resMult * react.mult;
  /* additive reactions (Aggravate/Spread) add a flat bonus per hit */
  const additiveFlat = react.flatBonus;

  const sources: DamageSource[] =
    input.sources && input.sources.filter((s) => s.enabled).length > 0
      ? input.sources.filter((s) => s.enabled)
      : [
          {
            key: input.baseline ?? "burst",
            sourceKey: "combat2",
            group: "burst",
            label: "Hit",
            mult: input.talentMult !== undefined ? Math.max(0, input.talentMult) : (talentMult > 0 ? talentMult : 100),
            enabled: true,
            hits: 1,
          },
        ];

  const perSource: PerSourceResult[] = sources.map((s) => {
    const isSunfellSlice =
      s.key.includes("sunfell") ||
      s.label.toLowerCase().includes("sunfell") ||
      s.fightingSpiritScaling !== undefined;

    const fsScaling = s.fightingSpiritScaling !== undefined
      ? s.fightingSpiritScaling
      : isSunfellSlice
        ? (s.mult >= 900 ? 3.40 : 2.88)
        : 0;

    const fsBonus = fsScaling > 0 ? Number((fsScaling * fightingSpirit).toFixed(2)) : 0;
    const baseMult = s.mult;
    const effectiveBaseMult = baseMult + fsBonus;

    /* Per-hit multipliers: explicit `mults` wins; otherwise `mult` × hits. */
    const rawMults =
      s.mults && s.mults.length > 0
        ? s.mults.filter((m) => m > 0)
        : Array(Math.max(1, Math.floor(s.hits ?? 1))).fill(baseMult);
    const hits = rawMults.length;

    const perHit: PerSourceHit[] = rawMults.map((m) => {
      const hitMult = m + fsBonus;
      const talentHitS = totalStat * (hitMult / 100);
      const nonCritS = talentHitS * perMult + additiveFlat;
      const critHitS = nonCritS * (1 + cdmgTotal / 100);
      const expectedS = nonCritS * (1 + (cdmgTotal / 100) * (rateTotal / 100));
      return {
        mult: hitMult,
        baseMult: m,
        fightingSpiritBonus: fsBonus,
        talentHit: talentHitS,
        nonCrit: nonCritS,
        critHit: critHitS,
        expected: expectedS,
      };
    });

    /* Per-hit values stay per hit; the summed totals are useful for
       "how much does one full cast deal" phrasing in the result UI. */
    const sum = (f: (h: PerSourceHit) => number) =>
      perHit.reduce((acc, h) => acc + f(h), 0);

    return {
      key: s.key,
      label: cleanParamPlaceholders(s.label),
      mult: effectiveBaseMult,
      baseMult,
      fightingSpiritBonus: fsBonus,
      enabled: s.enabled,
      hits,
      mults: perHit.map((h) => h.mult),
      perHit,
      talentHit: perHit[0]?.talentHit ?? 0,
      nonCrit: perHit[0]?.nonCrit ?? 0,
      critHit: perHit[0]?.critHit ?? 0,
      expected: perHit[0]?.expected ?? 0,
      /* full-cast totals = sum over all hits */
      talentHitTotal: sum((h) => h.talentHit),
      nonCritTotal: sum((h) => h.nonCrit),
      critHitTotal: sum((h) => h.critHit),
      expectedTotal: sum((h) => h.expected),
    };
  });

  const baselineKey =
    input.baseline &&
    perSource.some((s) => s.key === input.baseline)
      ? input.baseline
      : perSource[0]?.key ?? "burst";
  const baselineSource =
    perSource.find((s) => s.key === baselineKey) ?? perSource[0];

  const coopPlayers =
    input.coopPlayers && input.coopPlayers >= 2
      ? Math.min(4, Math.floor(input.coopPlayers))
      : 1;
  const coopHpMult = coopPlayers >= 2 ? COOP_HP_MULT[coopPlayers] ?? 2.85 : 1;

  const nonCrit = baselineSource?.nonCrit ?? 0;
  const critHit = baselineSource?.critHit ?? 0;
  const expected = baselineSource?.expected ?? 0;

  let diagnosticReason: string | undefined;
  if (expected === 0) {
    if (totalStat === 0) {
      diagnosticReason = "Base scaling stat (ATK/HP/DEF/EM) resolved to 0.";
    } else if (!baselineSource || baselineSource.mult === 0 || baselineSource.talentHit === 0) {
      diagnosticReason = "Talent scaling multiplier is 0% or not configured.";
    } else if (resMult === 0) {
      diagnosticReason = "Enemy is immune or has 100%+ resistance to this damage element.";
    } else if (defMult === 0) {
      diagnosticReason = "Enemy defense mitigation resolved to 100%.";
    } else {
      diagnosticReason = "Damage calculation resolved to 0 based on input parameters.";
    }
  }

  const damageEvent: DamageEvent = {
    sourceCharacter: input.element || "Character",
    sourceTalent: baselineSource?.label || "Hit",
    damageType: input.dmgType ?? "elemental",
    element: input.element || "Pyro",
    scalingStat: scale,
    scalingValue: totalStat,
    talentMultiplier: (baselineSource?.mult ?? talentMult) / 100,
    baseTalentMultiplier: baselineSource?.baseMult ? baselineSource.baseMult / 100 : undefined,
    fightingSpirit,
    fightingSpiritBonus: baselineSource?.fightingSpiritBonus,
    flatDamage: additiveFlat,
    damageBonus: dmgBonusTotal,
    exileCurseStacks,
    exileCurseDmgBonus,
    totalDmgBonusPercent: dmgBonusTotal,
    critRate: rateTotal,
    critDamage: cdmgTotal,
    reaction: react.name || "No Reaction",
    reactionMultiplier: react.mult,
    reactionBonus: b.reactionBonus,
    enemyLevel: enemyLv,
    enemyDefense: defMult,
    enemyDefenseReduction: defShred,
    enemyResistance: baseRes,
    enemyResistanceReduction: totalResShred,
    damageTakenModifiers: 0,
    conditionalModifiers: stateDmg,
    nonCrit,
    critHit,
    expected,
    diagnosticReason,
  };

  return {
    totalAtk,
    baseAtk,
    flatAtk: b.atkFlat,
    atkPct: b.atkPct,
    totalStat,
    scaleStat: scale,
    talentHit: baselineSource?.talentHit ?? 0,
    dmgBonusTotal,
    defMult,
    resMult,
    effRes,
    nonCrit,
    critHit,
    expected,
    totalResShred,
    cdmgTotal,
    rateTotal,
    baselineKey,
    perSource,
    enemyLv,
    coopHpMult,
    reaction: react,
    enemyRes,
    damageEvent,
    diagnosticReason,
  };
}

/** Reverse math: what non-crit or what Crit DMG% hits the damage cap.
 *  The Crit DMG is treated as FIXED at the user's value — the realistic lever
 *  a showcase player pulls is the non-crit RAW damage (bigger buff stack),
 *  so the primary output is the required non-crit at the current CDMG. */
export function requiredStats(target: number, nonCrit: number, cdmg: number) {
  const c = Math.max(0, cdmg);
  const requiredNonCrit = target / (1 + c / 100);
  /* How much EXTRA Crit DMG% would be needed if non-crit stayed put —
     clamped so it never shows a negative "requirement". */
  const requiredCdmg = nonCrit > 0 && nonCrit < target
    ? (target / nonCrit - 1) * 100
    : 0;
  return { requiredNonCrit, requiredCdmg };
}
