/* Central reaction engine for the Damage Lab.
 *
 * One registry (REACTION_REGISTRY) drives everything: which reactions exist,
 * what element triggers them, what aura they consume, which formula category
 * they fall into and the KQM coefficients. Availability is computed live from
 * the team composition AND the enemy's current aura — nothing is hand-picked
 * per matchup. "No Reaction" is always the default and a real calc mode.
 *
 * Categories (KQM rule):
 *  - amplifying    Melt / Vaporize — multiply the triggering hit (2× / 1.5×).
 *  - additive      Aggravate / Spread — flat bonus added to the hit.
 *  - transformative Overloaded, Superconduct, Electro-Charged, Swirl, Shatter,
 *                  Burning — independent level-based damage.
 *  - bloom         Bloom family — dendro cores, separate damage.
 *  - status        Freeze / Quicken — no direct damage, changes the aura.
 *  - geo           Crystallize — shield shard, no damage.
 */

import {
  amplifyingEmBonus,
  transformBase,
  transformativeEmBonus,
} from "@/lib/damage";

/* ---------------- Element / aura model ---------------- */

export type ElementType =
  | "pyro"
  | "hydro"
  | "cryo"
  | "electro"
  | "anemo"
  | "geo"
  | "dendro"
  | "physical";

export type AuraType =
  | "none"
  | "pyro"
  | "hydro"
  | "cryo"
  | "electro"
  | "dendro"
  | "quicken"
  | "frozen";

export type ReactionCategory =
  | "amplifying"
  | "additive"
  | "transformative"
  | "bloom"
  | "status"
  | "geo";

export type ReactionDef = {
  id: string;
  name: string;
  category: ReactionCategory;
  desc: string;
  /** Element that must be in the team to trigger this reaction. */
  trigger: ElementType;
  /** Aura required on the enemy (unless `anyAura`). */
  aura: AuraType;
  /** Amplifying multiplier (Vaporize/Melt: 2 forward / 1.5 reverse). */
  mult?: number;
  /** Transformative / bloom coefficient. */
  coefficient?: number;
  /** Additive reaction (Aggravate/Spread) — 1.15 × level base, flat add. */
  additive?: boolean;
  /** Element the reaction damage is dealt in (which RES applies). */
  damageElement?: ElementType;
  /** Hyperbloom / Burgeon need a Bloom core on the field. */
  needsCore?: boolean;
  /** Reaction changes the enemy state instead of dealing damage. */
  state?: "freeze" | "quicken";
  /** Swirl / Crystallize work against any elemental aura. */
  anyAura?: boolean;
  /** Two-element reactions (Overloaded, Superconduct, EC, Burning, Bloom,
      Freeze, Quicken) — EITHER element can trigger, the other is the aura. */
  pair?: [ElementType, ElementType];
};

export const REACTION_REGISTRY: ReactionDef[] = [
  /* Amplifying */
  { id: "vaporize", name: "Vaporize", category: "amplifying", trigger: "pyro", aura: "hydro", mult: 2, damageElement: "pyro", desc: "Pyro on Hydro aura — 2×" },
  { id: "vaporize-rev", name: "Vaporize (rev)", category: "amplifying", trigger: "hydro", aura: "pyro", mult: 1.5, damageElement: "hydro", desc: "Hydro on Pyro aura — 1.5×" },
  { id: "melt", name: "Melt", category: "amplifying", trigger: "pyro", aura: "cryo", mult: 2, damageElement: "pyro", desc: "Pyro on Cryo aura — 2×" },
  { id: "melt-rev", name: "Melt (rev)", category: "amplifying", trigger: "cryo", aura: "pyro", mult: 1.5, damageElement: "cryo", desc: "Cryo on Pyro aura — 1.5×" },

  /* Additive (need the Quicken state) */
  { id: "aggravate", name: "Aggravate", category: "additive", trigger: "electro", aura: "quicken", additive: true, damageElement: "electro", desc: "Electro on Quicken — flat bonus" },
  { id: "spread", name: "Spread", category: "additive", trigger: "dendro", aura: "quicken", additive: true, damageElement: "dendro", desc: "Dendro on Quicken — flat bonus" },

  /* Transformative */
  { id: "overloaded", name: "Overloaded", category: "transformative", trigger: "pyro", aura: "electro", pair: ["pyro", "electro"], coefficient: 2, damageElement: "pyro", desc: "Pyro + Electro" },
  { id: "electrocharged", name: "Electro-Charged", category: "transformative", trigger: "electro", aura: "hydro", pair: ["hydro", "electro"], coefficient: 1.2, damageElement: "electro", desc: "Hydro + Electro (per tick)" },
  { id: "superconduct", name: "Superconduct", category: "transformative", trigger: "electro", aura: "cryo", pair: ["cryo", "electro"], coefficient: 1, damageElement: "cryo", desc: "Cryo + Electro" },
  { id: "swirl", name: "Swirl", category: "transformative", trigger: "anemo", aura: "none", anyAura: true, coefficient: 0.6, damageElement: "anemo", desc: "Anemo + elemental aura" },
  { id: "shatter", name: "Shatter", category: "transformative", trigger: "physical", aura: "frozen", coefficient: 1.5, damageElement: "physical", desc: "Heavy hit on Frozen" },
  { id: "burning", name: "Burning", category: "transformative", trigger: "pyro", aura: "dendro", pair: ["pyro", "dendro"], coefficient: 0.25, damageElement: "pyro", desc: "Pyro on Dendro (per tick)" },

  /* Bloom family (cores) */
  { id: "bloom", name: "Bloom", category: "bloom", trigger: "hydro", aura: "dendro", pair: ["hydro", "dendro"], coefficient: 1, damageElement: "dendro", desc: "Hydro on Dendro - creates a core" },
  { id: "hyperbloom", name: "Hyperbloom", category: "bloom", trigger: "electro", aura: "dendro", needsCore: true, coefficient: 3, damageElement: "dendro", desc: "Electro hits a Bloom core" },
  { id: "burgeon", name: "Burgeon", category: "bloom", trigger: "pyro", aura: "dendro", needsCore: true, coefficient: 3, damageElement: "dendro", desc: "Pyro hits a Bloom core" },

  /* Status (no damage, changes aura/state) */
  { id: "freeze", name: "Freeze", category: "status", trigger: "cryo", aura: "hydro", pair: ["cryo", "hydro"], state: "freeze", desc: "Cryo + Hydro - no direct damage" },
  { id: "quicken", name: "Quicken", category: "status", trigger: "electro", aura: "dendro", pair: ["dendro", "electro"], state: "quicken", desc: "Electro + Dendro - enables Aggravate/Spread" },

  /* Geo (shield shard, no damage) */
  { id: "crystallize", name: "Crystallize", category: "geo", trigger: "geo", aura: "none", anyAura: true, desc: "Geo + elemental aura — shield shard" },
];

export function getReactionById(id: string): ReactionDef | undefined {
  return REACTION_REGISTRY.find((r) => r.id === id);
}

/** Every element that can appear as an enemy aura. */
export const AURA_ELEMENTS: AuraType[] = ["none", "pyro", "hydro", "cryo", "electro", "dendro"];

/* ---------------- Reaction scenario ---------------- */

export type ReactionScenario = {
  /** Reaction id; "" = No Reaction. */
  reactionId: string;
  /** Display name of the character that owns the trigger (EM/level source). */
  triggerCharacter: string;
  /** Element of the triggering attack. */
  triggerElement: ElementType;
  /** Aura currently on the enemy. */
  auraElement: AuraType;
  /** EM of the TRIGGERING character — never the whole team / main DPS blindly. */
  triggerEM: number;
  /** Level of the TRIGGERING character — drives transformative base damage. */
  triggerLevel: number;
  /** Whether the reaction actually fires (toggle). */
  enabled: boolean;
  /** Bloom core on the field (required for Hyperbloom / Burgeon). */
  dendroCore?: boolean;
};

export const NO_REACTION: ReactionScenario = {
  reactionId: "",
  triggerCharacter: "",
  triggerElement: "physical",
  auraElement: "none",
  triggerEM: 0,
  triggerLevel: 90,
  enabled: true,
};

/* ---------------- Availability (dynamic, aura-aware) ---------------- */

const isAuraElement = (a: AuraType): boolean =>
  a === "pyro" || a === "hydro" || a === "cryo" || a === "electro" || a === "dendro";

/**
 * Which reactions can fire given the team's elements and the enemy's current
 * aura. Both sides matter:
 *   - the trigger element must be present in the team,
 *   - the aura must be on the enemy OR be applicable by another team member
 *     (e.g. a Pyro DPS + Hydro support can Vaporize even when the enemy has no
 *     aura selected yet, because the support applies Hydro).
 * State reactions (Freeze / Quicken) and the Bloom family are derived from the
 * element combination, not a single aura element.
 */
export function getAvailableReactions(
  teamElements: string[],
  enemyAura: AuraType = "none"
): ReactionDef[] {
  const t = new Set(teamElements.map((e) => e.toLowerCase()));
  const has = (e: string) => t.has(e);

  const quickenPossible =
    (has("dendro") && has("electro")) || enemyAura === "quicken";
  const freezePossible =
    (has("cryo") && has("hydro")) ||
    (enemyAura === "cryo" && has("hydro")) ||
    (enemyAura === "hydro" && has("cryo")) ||
    enemyAura === "frozen";
  const bloomPossible =
    (has("dendro") && has("hydro")) ||
    (enemyAura === "dendro" && has("hydro")) ||
    (enemyAura === "hydro" && has("dendro"));

  const available: ReactionDef[] = [];
  for (const def of REACTION_REGISTRY) {
    let ok = false;
    switch (def.id) {
      case "aggravate":
      case "spread":
        ok = has(def.trigger) && quickenPossible;
        break;
      case "freeze":
        ok = freezePossible;
        break;
      case "quicken":
        ok = has("dendro") && has("electro");
        break;
      case "shatter":
        ok = freezePossible;
        break;
      case "hyperbloom":
        ok = bloomPossible && has("electro");
        break;
      case "burgeon":
        ok = bloomPossible && has("pyro");
        break;
      case "bloom":
        ok = bloomPossible;
        break;
      default:
        if (def.pair) {
          const [a, b] = def.pair;
          ok =
            (has(a) && has(b)) ||
            (has(a) && enemyAura === b) ||
            (has(b) && enemyAura === a);
        } else if (def.anyAura) {
          const someAuraInTeam = ["pyro", "hydro", "cryo", "electro"].some(has);
          ok = has(def.trigger) && (isAuraElement(enemyAura) || someAuraInTeam);
        } else {
          ok =
            has(def.trigger) &&
            (enemyAura === def.aura || isAuraElement(def.aura as AuraType) && has(def.aura as string));
        }
    }
    if (ok) available.push(def);
  }
  return available;
}

/** Elements that can trigger a given reaction (both for two-element ones). */
export function getReactionTriggers(def: ReactionDef): ElementType[] {
  if (def.pair) return def.pair;
  return [def.trigger];
}

/* ---------------- Damage computation ---------------- */

export type ReactionComputeCtx = {
  /** Talent hit (stat × mult / 100) — pre DMG/DEF/RES. */
  baseHit: number;
  /** Damage% total in percent units (100 + dmg% + state). */
  dmgBonusTotal: number;
  /** DEF multiplier. */
  defMult: number;
  /** % Reaction DMG bonus from the buff stack (Flower of Paradise Lost etc.). */
  reactionBonus: number;
  /** Return the RES multiplier (0-1-ish) for a given element on this enemy. */
  resForElement: (el: ElementType) => number;
};

export type ReactionResult = {
  id: string;
  name: string;
  category: ReactionCategory | null;
  desc: string;
  /** Amplifying multiplier (2 / 1.5), 1 when n/a. */
  mult: number;
  /** EM contribution: 1 + bonus (amplifying / additive / transformative). */
  emBonus: number;
  /** EM actually used — belongs to the trigger character. */
  em: number;
  /** Level of the trigger character. */
  level: number;
  /** Additive flat damage added per hit (Aggravate / Spread). */
  flatBonus: number;
  /** Independent transformative / bloom damage line. */
  separateDamage: number;
  /** % Reaction DMG bonus applied. */
  reactionDmgBonus: number;
  /** Human-readable formula. */
  formula: string;
};

export const NO_REACTION_RESULT: ReactionResult = {
  id: "",
  name: "No Reaction",
  category: null,
  desc: "No elemental reaction — straight damage.",
  mult: 1,
  emBonus: 1,
  em: 0,
  level: 90,
  flatBonus: 0,
  separateDamage: 0,
  reactionDmgBonus: 0,
  formula: "× 1.000",
};

/** Resolve the full reaction damage math for a scenario against a target. */
export function computeReaction(
  scenario: ReactionScenario,
  ctx: ReactionComputeCtx
): ReactionResult {
  const def = getReactionById(scenario.reactionId);
  if (!def || !scenario.enabled) return NO_REACTION_RESULT;

  const em = Math.max(0, scenario.triggerEM);
  const level = scenario.triggerLevel;
  const rb = ctx.reactionBonus;
  const resMult = ctx.resForElement(def.damageElement ?? "physical");

  switch (def.category) {
    case "amplifying": {
      const emB = amplifyingEmBonus(em);
      const mult = (def.mult ?? 1) * (1 + emB);
      return {
        id: def.id,
        name: def.name,
        category: def.category,
        desc: def.desc,
        mult,
        emBonus: 1 + emB,
        em,
        level,
        flatBonus: 0,
        separateDamage: 0,
        reactionDmgBonus: rb,
        formula: `${(def.mult ?? 1).toFixed(1)} × (1 + ${(emB * 100).toFixed(1)}%) = ${mult.toFixed(3)}×`,
      };
    }
    case "additive": {
      /* KQM: bonus = 1.15 × LevelBase × (1 + Reaction% bonus) × (1 + 5×EM)
         × (1 + DMG%) × (1 − RES). Not affected by DEF, can crit. */
      const emB = transformativeEmBonus(em);
      const base = transformBase(level) * 1.15;
      const flatBonus =
        base *
        (1 + rb / 100) *
        (1 + 5 * emB) *
        (ctx.dmgBonusTotal / 100) *
        resMult;
      return {
        id: def.id,
        name: def.name,
        category: def.category,
        desc: def.desc,
        mult: 1,
        emBonus: 1 + 5 * emB,
        em,
        level,
        flatBonus,
        separateDamage: 0,
        reactionDmgBonus: rb,
        formula: `${base.toFixed(1)} × (1 + ${(5 * emB * 100).toFixed(1)}% EM + ${rb}% Rxn) × ${(ctx.dmgBonusTotal / 100).toFixed(2)} × ${resMult.toFixed(2)}`,
      };
    }
    case "transformative":
    case "bloom": {
      const emB = transformativeEmBonus(em);
      const separateDamage =
        transformBase(level) *
        (def.coefficient ?? 1) *
        (1 + emB + rb / 100) *
        resMult;
      return {
        id: def.id,
        name: def.name,
        category: def.category,
        desc: def.desc,
        mult: 1,
        emBonus: 1 + emB,
        em,
        level,
        flatBonus: 0,
        separateDamage,
        reactionDmgBonus: rb,
        formula: `${transformBase(level).toFixed(1)} × ${(def.coefficient ?? 1)} × (1 + ${(emB * 100).toFixed(1)}% EM + ${rb}% Rxn) × ${resMult.toFixed(2)}`,
      };
    }
    default:
      /* status / geo — no damage, but still a real scenario for the aura. */
      return {
        id: def.id,
        name: def.name,
        category: def.category,
        desc: def.desc,
        mult: 1,
        emBonus: 1,
        em,
        level,
        flatBonus: 0,
        separateDamage: 0,
        reactionDmgBonus: rb,
        formula: "No direct damage — changes the enemy aura.",
      };
  }
}