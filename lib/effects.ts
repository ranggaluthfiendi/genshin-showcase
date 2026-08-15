import type { AggregatedBuffs } from "@/lib/damage";

/**
 * Effect Source Types - what generated this effect
 */
export type EffectSourceType =
  | "character_passive"
  | "character_skill"
  | "character_burst"
  | "character_normal_attack"
  | "character_charged_attack"
  | "character_plunge"
  | "character_mechanic"
  | "constellation"
  | "weapon_passive"
  | "weapon_refinement"
  | "artifact_2pc"
  | "artifact_4pc"
  | "artifact_conditional"
  | "food"
  | "potion"
  | "support_passive"
  | "support_skill"
  | "support_burst"
  | "support_constellation"
  | "support_weapon"
  | "support_artifact"
  | "custom"
  | "enemy_debuff"
  | "reaction"
  | "resonance";

/**
 * Effect Target Types - who receives this effect
 */
export type EffectTargetType =
  | "self"
  | "main_dps"
  | "support"
  | "support_1"
  | "support_2"
  | "support_3"
  | "optional_support"
  | "party"
  | "all_allies"
  | "specific_character"
  | "enemy";

/**
 * Effect Operation Types - how the effect modifies stats
 */
export type EffectOperationType =
  | "add_flat"
  | "add_percent"
  | "multiply"
  | "set_value"
  | "reduce_flat"
  | "reduce_percent";

/**
 * Stat keys that effects can modify
 */
export type EffectStatKey = keyof AggregatedBuffs | "talent_na" | "talent_skill" | "talent_burst";

/**
 * Universal Stack metadata — how an effect builds, holds and scales with
 * stacks. Derivable from description text (extractStackMeta) or attached
 * manually (parseStatus: "manually_verified"). No per-item special-casing:
 * any effect that carries `stacks` is driven by the same runtime resolver.
 */
export interface EffectStackMeta {
  hasStacks: boolean;
  /** Hard cap on stack count (0 = effect present but non-stacking). */
  maximumStacks: number;
  /** Flat value added to the effect for each stack ("each stack provides X"). */
  perStack?: number;
  /** Percent of the effect's BASE value added per stack — e.g. Crimson Witch:
   *  2pc bonus increased by 50% of its starting value per stack. */
  perStackPercent?: number;
  /** Exact value at each stack count, index = stacks (0..maximumStacks). */
  valueTable?: (number | null)[];
  /** A one-time jump at a stack threshold ("Once 2 stacks are reached, the
   *  2-set effect is increased by 100%"). */
  thresholdPercent?: { at: number; percent: number };
  /** Bonus effects that unlock at >= N stacks (e.g. Pale Flame's 2-stack
   *  bonus) — flat additions to the listed stat. */
  thresholdValues?: { at: number; value: number; stat: EffectStatKey }[];
  /** How stacks are gained, human-readable ("Elemental Skill", "On hit"). */
  trigger?: string;
  /** Seconds each stack persists. */
  duration?: number;
  /** Cooldown in seconds between gaining stacks. */
  cooldown?: number;
  /** Gaining a stack refreshes the duration of existing stacks. */
  refresh?: boolean;
  /** Stacks persist when the character leaves the field. */
  persistsOnSwap?: boolean;
  /** Stacks keep building/applying while the holder is off-field. */
  persistsOffField?: boolean;
  /** The description snippet the metadata was derived from. */
  sourceText?: string;
}

/**
 * Universal Condition metadata — the combat-state gate an effect needs before
 * its value counts. `type: "state"` is a named state flag the user can toggle
 * (Nightsoul's Blessing, Serene Nightshade, ...); the others are descriptive
 * conditions surfaced in the UI. `multiplier` scales the effect value when the
 * condition is met ("Scorching Brilliance effects are increased by 75%").
 */
export type EffectConditionType =
  | "state"
  | "on_field"
  | "off_field"
  | "shielded"
  | "hp_below"
  | "hp_above"
  | "enemy_hp_below"
  | "aura"
  | "reaction"
  | "text";

export interface EffectConditionInfo {
  type: EffectConditionType;
  /** The value the condition needs (state name, HP %, element...). */
  value?: string | number;
  /** Human label — also the runtime flag key for `state` conditions. */
  label: string;
  /** When met, the buff's value is multiplied by this factor (1.75 = +75%). */
  multiplier?: number;
  sourceText?: string;
}

export interface EffectCooldownInfo {
  seconds: number;
  sourceText?: string;
}

export interface EffectDurationInfo {
  seconds: number;
  /** Duration that can be extended by in-combat triggers. */
  extension?: {
    perTrigger: number;
    maxExtension: number;
    trigger: string;
  };
  /** Duration does not tick down while the holder is off-field. */
  pauseWhileOffField?: boolean;
  sourceText?: string;
}

/** How confidently an effect's value/metadata matches its source text. */
export type EffectParseStatus =
  | "parsed"
  | "partially_parsed"
  | "unparsed"
  | "manually_verified";

/** Effect trigger as a short, human-readable label ("Elemental Skill", "On hit"). */
export type EffectTrigger = string;

/**
 * Core Effect Model - represents any game mechanic that modifies combat state
 */
export interface Effect {
  /** Unique identifier for this effect instance */
  id: string;

  /** Source information */
  sourceId: string;
  sourceType: EffectSourceType;
  sourceName: string;
  sourceCharacter?: string;

  /** Target information */
  targetType: EffectTargetType;
  targetId?: string;

  /** Effect details */
  stat: EffectStatKey;
  operation: EffectOperationType;
  value: number;
  valueType: "flat" | "percent";

  /** Scaling information */
  scaling?: {
    refinement?: Record<number, number>;
    talentLevel?: Record<number, number>;
    characterLevel?: Record<number, number>;
    stacks?: { current: number; max: number; perStack: number };
  };

  /** Conditions for activation */
  condition?: {
    type: "always" | "hp_threshold" | "enemy_hp_threshold" | "after_skill" | "after_burst" | "after_reaction" | "on_field" | "off_field" | "stack_count" | "element_match" | "weapon_type" | "constellation";
    value?: number | string;
    description?: string;
  };

  /** Duration information */
  duration?: {
    seconds?: number;
    stacks?: number;
    description?: string;
  };

  /** Universal stack metadata — see EffectStackMeta. */
  stacks?: EffectStackMeta;
  /** Universal combat-state condition — see EffectConditionInfo. */
  conditionInfo?: EffectConditionInfo;
  /** Recast/cooldown on the effect's trigger. */
  cooldown?: EffectCooldownInfo;
  /** Duration model incl. extensions / off-field pause. */
  durationInfo?: EffectDurationInfo;
  /** Short human-readable trigger ("Elemental Skill", "On hit"). */
  trigger?: string;
  /** Confidence in the extracted value/metadata. */
  parseStatus?: EffectParseStatus;

  /** State */
  enabled: boolean;
  description: string;

  /** Metadata */
  refinement?: number;
  talentLevel?: number;
  constellationRequirement?: number;
}

/**
 * Effect Registry - centralized storage and management of all effects
 */
export class EffectRegistry {
  private effects: Map<string, Effect> = new Map();

  /**
   * Register a new effect
   */
  register(effect: Effect): void {
    this.effects.set(effect.id, effect);
  }

  /**
   * Register multiple effects
   */
  registerMany(effects: Effect[]): void {
    for (const effect of effects) {
      this.register(effect);
    }
  }

  /**
   * Get an effect by ID
   */
  get(id: string): Effect | undefined {
    return this.effects.get(id);
  }

  /**
   * Get all effects
   */
  getAll(): Effect[] {
    return Array.from(this.effects.values());
  }

  /**
   * Get effects by source
   */
  getBySource(sourceId: string): Effect[] {
    return this.getAll().filter(e => e.sourceId === sourceId);
  }

  /**
   * Get effects by source type
   */
  getBySourceType(sourceType: EffectSourceType): Effect[] {
    return this.getAll().filter(e => e.sourceType === sourceType);
  }

  /**
   * Get effects by target
   */
  getByTarget(targetType: EffectTargetType): Effect[] {
    return this.getAll().filter(e => e.targetType === targetType);
  }

  /**
   * Get enabled effects only
   */
  getEnabled(): Effect[] {
    return this.getAll().filter(e => e.enabled);
  }

  /**
   * Toggle an effect's enabled state
   */
  toggle(id: string): void {
    const effect = this.effects.get(id);
    if (effect) {
      effect.enabled = !effect.enabled;
    }
  }

  /**
   * Set an effect's enabled state
   */
  setEnabled(id: string, enabled: boolean): void {
    const effect = this.effects.get(id);
    if (effect) {
      effect.enabled = enabled;
    }
  }

  /**
   * Remove an effect
   */
  remove(id: string): void {
    this.effects.delete(id);
  }

  /**
   * Remove all effects from a source
   */
  removeBySource(sourceId: string): void {
    const toRemove = this.getBySource(sourceId);
    for (const effect of toRemove) {
      this.effects.delete(effect.id);
    }
  }

  /**
   * Clear all effects
   */
  clear(): void {
    this.effects.clear();
  }

  /**
   * Update effect value (for refinement/talent changes)
   */
  updateValue(id: string, value: number): void {
    const effect = this.effects.get(id);
    if (effect) {
      effect.value = value;
    }
  }

  /**
   * Update effect refinement and recalculate value
   */
  updateRefinement(id: string, refinement: number): void {
    const effect = this.effects.get(id);
    if (effect && effect.scaling?.refinement) {
      effect.refinement = refinement;
      const newValue = effect.scaling.refinement[refinement];
      if (newValue !== undefined) {
        effect.value = newValue;
      }
    }
  }
}

/**
 * Effect Resolver - resolves all active effects into stat modifiers
 */
export function resolveEffects(effects: Effect[]): AggregatedBuffs {
  const result: AggregatedBuffs = {
    atkFlat: 0,
    atkPct: 0,
    defFlat: 0,
    defPct: 0,
    hpFlat: 0,
    hpPct: 0,
    em: 0,
    er: 0,
    critRate: 0,
    critDmg: 0,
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
    defShred: 0,
    reactionBonus: 0,
  };

  const enabledEffects = effects.filter(e => e.enabled);

  for (const effect of enabledEffects) {
    const stat = effect.stat as keyof AggregatedBuffs;
    if (!(stat in result)) continue;

    const value = effect.value;

    switch (effect.operation) {
      case "add_flat":
        (result[stat] as number) += value;
        break;
      case "add_percent":
        (result[stat] as number) += value;
        break;
      case "multiply":
        (result[stat] as number) *= (1 + value / 100);
        break;
      case "reduce_flat":
        (result[stat] as number) -= value;
        break;
      case "reduce_percent":
        (result[stat] as number) -= value;
        break;
    }
  }

  return result;
}

/**
 * Get effect value at specific refinement
 */
export function getEffectValueAtRefinement(
  effect: Effect,
  refinement: number
): number {
  if (!effect.scaling?.refinement) {
    return effect.value;
  }
  return effect.scaling.refinement[refinement] ?? effect.value;
}

/**
 * Create a weapon passive effect
 */
export function createWeaponPassiveEffect(
  weaponId: string,
  weaponName: string,
  passiveName: string,
  description: string,
  stat: EffectStatKey,
  operation: EffectOperationType,
  value: number,
  valueType: "flat" | "percent",
  targetType: EffectTargetType,
  refinementScaling: Record<number, number>,
  condition?: Effect["condition"]
): Effect {
  return {
    id: `weapon-${weaponId}-passive`,
    sourceId: weaponId,
    sourceType: "weapon_passive",
    sourceName: weaponName,
    targetType,
    stat,
    operation,
    value,
    valueType,
    scaling: {
      refinement: refinementScaling,
    },
    condition,
    enabled: true,
    description,
    refinement: 1,
  };
}

/**
 * Create an artifact set effect
 */
export function createArtifactSetEffect(
  setId: string,
  setName: string,
  pieceCount: 2 | 4,
  description: string,
  stat: EffectStatKey,
  operation: EffectOperationType,
  value: number,
  valueType: "flat" | "percent",
  targetType: EffectTargetType,
  condition?: Effect["condition"]
): Effect {
  return {
    id: `artifact-${setId}-${pieceCount}pc`,
    sourceId: setId,
    sourceType: pieceCount === 2 ? "artifact_2pc" : "artifact_4pc",
    sourceName: setName,
    targetType,
    stat,
    operation,
    value,
    valueType,
    condition,
    enabled: true,
    description,
  };
}

/**
 * Create a character effect (passive/skill/burst)
 */
export function createCharacterEffect(
  characterName: string,
  effectType: EffectSourceType,
  effectName: string,
  description: string,
  stat: EffectStatKey,
  operation: EffectOperationType,
  value: number,
  valueType: "flat" | "percent",
  targetType: EffectTargetType,
  condition?: Effect["condition"]
): Effect {
  return {
    id: `char-${characterName}-${effectType}-${effectName.toLowerCase().replace(/\s+/g, "-")}`,
    sourceId: characterName,
    sourceType: effectType,
    sourceName: effectName,
    sourceCharacter: characterName,
    targetType,
    stat,
    operation,
    value,
    valueType,
    condition,
    enabled: true,
    description,
  };
}

/**
 * Create a constellation effect
 */
export function createConstellationEffect(
  characterName: string,
  constellationLevel: number,
  effectName: string,
  description: string,
  stat: EffectStatKey,
  operation: EffectOperationType,
  value: number,
  valueType: "flat" | "percent",
  targetType: EffectTargetType,
  condition?: Effect["condition"]
): Effect {
  return {
    id: `char-${characterName}-c${constellationLevel}-${effectName.toLowerCase().replace(/\s+/g, "-")}`,
    sourceId: characterName,
    sourceType: "constellation",
    sourceName: effectName,
    sourceCharacter: characterName,
    targetType,
    stat,
    operation,
    value,
    valueType,
    constellationRequirement: constellationLevel,
    condition,
    enabled: true,
    description,
  };
}
