/* Runtime combat-state for effects: how many stacks are up, which named
 * states are active. This is the ONE resolver every effect flows through —
 * nothing here knows about any specific artifact, weapon or character, so new
 * data with stack/condition metadata works without new code.
 */

import type {
  EffectConditionInfo,
  EffectStackMeta,
} from "@/lib/effects";

/** Runtime state for a single effect row. */
export interface EffectRuntimeState {
  /** Current stack count (0..maximumStacks, clamped by the resolver). */
  stacks: number;
  /** Named-state flags — keyed by the condition's label ("Nightsoul's
   *  Blessing") so toggles are data-driven, never hardcoded. */
  flags: Record<string, boolean>;
  /** Note selector for The Widsith (recitative | aria | interlude | none) */
  widsithNote?: string;
}

export function emptyEffectRuntime(): EffectRuntimeState {
  return { stacks: 0, flags: {}, widsithNote: undefined };
}

export function clampStacks(stacks: number, max: number): number {
  if (!Number.isFinite(stacks)) return 0;
  return Math.max(0, Math.min(max, Math.floor(stacks)));
}

/** Sanitize any user-provided runtime record against the effect's metadata
 *  (stack caps are data, so a stale/saved high value can never overflow). */
export function runtimeFor(
  meta: EffectStackMeta | undefined,
  raw: EffectRuntimeState | undefined
): EffectRuntimeState {
  const max = meta?.hasStacks ? meta.maximumStacks : 0;
  return {
    stacks: clampStacks(raw?.stacks ?? 0, max),
    flags: { ...(raw?.flags ?? {}) },
    widsithNote: raw?.widsithNote,
  };
}

/** Multiplier applied to an effect's base value at a given stack count. */
export function stackMultiplier(
  meta: EffectStackMeta | undefined,
  stacks: number
): number {
  if (!meta?.hasStacks || stacks <= 0) return 1;
  if (meta.perStackPercent !== undefined) {
    return 1 + (meta.perStackPercent / 100) * stacks;
  }
  if (meta.thresholdPercent && stacks >= meta.thresholdPercent.at) {
    return 1 + meta.thresholdPercent.percent / 100;
  }
  if (meta.valueTable && meta.valueTable[stacks] != null) {
    const base = meta.valueTable[0] ?? meta.valueTable[stacks] ?? 0;
    if (base !== 0) return (meta.valueTable[stacks] as number) / base;
  }
  return 1;
}

/** Flat amount ADDED per stack (perStack), for stat-per-stack effects. */
export function stackFlatAddition(
  meta: EffectStackMeta | undefined,
  stacks: number
): number {
  if (!meta?.hasStacks || stacks <= 0 || meta.perStack === undefined) return 0;
  return meta.perStack * stacks;
}

/** Threshold bonuses that unlock at >= N stacks (flat value additions). */
export function thresholdAdditions(
  meta: EffectStackMeta | undefined,
  stacks: number,
  stat?: string
): number {
  if (!meta?.hasStacks || stacks <= 0) return 0;
  let total = 0;
  for (const t of meta.thresholdValues ?? []) {
    if (stacks >= t.at && (!stat || t.stat === stat)) total += t.value;
  }
  return total;
}

/** Multiplier applied when a named-state condition is active. */
export function conditionMultiplier(
  info: EffectConditionInfo | undefined,
  flags: Record<string, boolean>
): number {
  if (!info) return 1;
  if (info.type !== "state" || info.multiplier === undefined) return 1;
  return flags[info.label] && info.multiplier ? info.multiplier : 1;
}

/** Whether a named-state condition is currently active (for UI toggles). */
export function conditionActive(
  info: EffectConditionInfo | undefined,
  flags: Record<string, boolean>
): boolean {
  return !!info && info.type === "state" && !!flags[info.label];
}

/** Resolve a single numeric stat through stacks + condition state. */
export function resolveValueAtRuntime(
  base: number,
  meta: { stacks?: EffectStackMeta; conditionInfo?: EffectConditionInfo } | undefined,
  state: EffectRuntimeState
): number {
  const sm = stackMultiplier(meta?.stacks, state.stacks);
  const flat = stackFlatAddition(meta?.stacks, state.stacks);
  const cm = conditionMultiplier(meta?.conditionInfo, state.flags);
  return (base * sm + flat) * cm;
}

/** Resolve a partial buff record (many stats) through stacks + condition. */
export function resolveRecordAtRuntime(
  value: Record<string, number>,
  meta: { stacks?: EffectStackMeta; conditionInfo?: EffectConditionInfo } | undefined,
  state: EffectRuntimeState
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = resolveValueAtRuntime(v, meta, state);
  }
  return out;
}

/** Label for the state flag an effect's condition maps to ("" = none). */
export function stateFlagLabel(
  info: EffectConditionInfo | undefined
): string | undefined {
  if (info && info.type === "state") return info.label;
  return undefined;
}