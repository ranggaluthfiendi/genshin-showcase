/* Team buff engine for the Damage Lab team builder.
 *
 * Genshin Optimizer-style model:
 *  - up to 4 support slots, each holding ANY character (free-form, no
 *    per-character preset required)
 *  - every buff is a discrete, editable, toggleable row that aggregates into
 *    the same BuffDef shape the Showcase pipeline understands
 *  - known support kits / weapon passives / artifact 4pc are auto-computed
 *    from live stats as a convenience, but users can also add any buff from
 *    a catalog or define fully custom ones — nothing is locked to a character
 *  - elemental resonance is auto-detected from the team composition
 */

import type { AggregatedBuffs, DamageSource } from "@/lib/damage";
import type {
  Effect,
  EffectConditionInfo,
  EffectCooldownInfo,
  EffectDurationInfo,
  EffectParseStatus,
  EffectStackMeta,
} from "@/lib/effects";
import {
  type EffectRuntimeState,
  resolveRecordAtRuntime,
  runtimeFor,
  stateFlagLabel,
} from "@/lib/effect-state";
import { parseArtifactEffect, extractSetAmplifier } from "@/lib/effect-parser";

/* ---------------- Value model ---------------- */

export type TeamBuffValue = Partial<AggregatedBuffs>;

/** Every stat a buff can touch (drives the editable rows). */
export const BUFF_FIELDS: {
  key: keyof AggregatedBuffs;
  label: string;
  unit: string;
}[] = [
  { key: "atkFlat", label: "Flat ATK", unit: "" },
  { key: "atkPct", label: "ATK%", unit: "%" },
  { key: "defFlat", label: "Flat DEF", unit: "" },
  { key: "defPct", label: "DEF%", unit: "%" },
  { key: "hpFlat", label: "Flat HP", unit: "" },
  { key: "hpPct", label: "HP%", unit: "%" },
  { key: "dmgBonus", label: "DMG%", unit: "%" },
  { key: "dmgBonusPyro", label: "Pyro DMG%", unit: "%" },
  { key: "dmgBonusHydro", label: "Hydro DMG%", unit: "%" },
  { key: "dmgBonusCryo", label: "Cryo DMG%", unit: "%" },
  { key: "dmgBonusElectro", label: "Electro DMG%", unit: "%" },
  { key: "dmgBonusAnemo", label: "Anemo DMG%", unit: "%" },
  { key: "dmgBonusGeo", label: "Geo DMG%", unit: "%" },
  { key: "dmgBonusDendro", label: "Dendro DMG%", unit: "%" },
  { key: "dmgBonusPhys", label: "Phys DMG%", unit: "%" },
  { key: "resShred", label: "RES Shred", unit: "%" },
  { key: "resShredPhys", label: "Phys RES Shred", unit: "%" },
  { key: "critRate", label: "CRIT Rate", unit: "%" },
  { key: "critDmg", label: "CRIT DMG", unit: "%" },
  { key: "em", label: "EM", unit: "" },
  { key: "er", label: "ER", unit: "%" },
  { key: "defShred", label: "DEF Shred", unit: "%" },
  { key: "reactionBonus", label: "Reaction DMG", unit: "%" },
];

/* ---------------- Editable buff rows ---------------- */

export type BuffScope = "team" | "self" | "party" | "active";

export type EditableBuff = {
  id: string;
  name: string;
  desc?: string;
  source:
    | "kit"
    | "constellation"
    | "weapon"
    | "artifact"
    | "catalog"
    | "custom"
    | "resonance"
    | "food";
  /** Editable numbers — the user owns these. */
  value: TeamBuffValue;
  /** team = applies to the DPS · self = only the holder's own stats. */
  scope: BuffScope;
  on: boolean;
};

/* ---------------- Team member ---------------- */

export type TeamMemberStats = {
  atk: number;
  hp: number;
  em: number;
  def: number;
  er: number;
  critRate: number;
  critDmg: number;
  dmgBonus: number;
  dmgBonusPhys: number;
  atkPct: number;
  atkFlat: number;
  defPct: number;
  defFlat: number;
  hpPct: number;
  hpFlat: number;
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

export type ArtifactSlot = {
  setId: string; // "" = none
  /** "4pc" = full set (primary) · "2pc" = half set (2+2 combo). */
  bonus: "4pc" | "2pc";
  /** Buff may be toggled off (showcase buff expired / not active). */
  on: boolean;
};

/** Field classification for a character. */
export type FieldType = "onfield" | "offfield";

export const MAX_ONFIELD_SUPPORTS = 3;

/**
 * Derives field classification from role, support slot index, and explicit fieldType.
 *
 * Rules (single source of truth):
 *  - DPS (role = "dps")          → always "onfield"
 *  - Support explicit fieldType  → user's manual selection if set ("onfield" | "offfield")
 *  - Default fallback:
 *      - Support index 0–2       → "onfield"  (Support 1, 2, 3)
 *      - Support index 3+        → "offfield" (Support 4, 5, 6 …)
 */
export function getFieldType(
  role: "dps" | "support",
  supportSlotIndex?: number,
  explicitFieldType?: FieldType
): FieldType {
  if (role === "dps") return "onfield";
  if (explicitFieldType) return explicitFieldType;
  return (supportSlotIndex ?? 0) < 3 ? "onfield" : "offfield";
}

/** Count how many supports currently have fieldType === "onfield" */
export function getOnFieldSupportCount(members: TeamMember[]): number {
  return members.filter((m, idx) => {
    if (!m.charName) return false;
    const ft = getFieldType("support", idx, m.fieldType);
    return ft === "onfield";
  }).length;
}

/** Check if a support member can be set to on-field without exceeding MAX_ONFIELD_SUPPORTS (3) */
export function canSetOnFieldSupport(
  members: TeamMember[],
  targetMemberIndex: number
): boolean {
  const target = members[targetMemberIndex];
  if (!target) return false;
  const currentFt = getFieldType("support", targetMemberIndex, target.fieldType);
  if (currentFt === "onfield") return true; // Already onfield
  const onFieldCount = getOnFieldSupportCount(members);
  return onFieldCount < MAX_ONFIELD_SUPPORTS;
}

/** Set support fieldType with strict validation */
export function setSupportFieldType(
  members: TeamMember[],
  targetMemberIndex: number,
  nextFieldType: FieldType
): { success: boolean; members: TeamMember[]; error?: string } {
  if (targetMemberIndex < 0 || targetMemberIndex >= members.length) {
    return { success: false, members, error: "Invalid support index" };
  }

  if (nextFieldType === "onfield" && !canSetOnFieldSupport(members, targetMemberIndex)) {
    return {
      success: false,
      members,
      error: "Maximum 3 On-field Supports allowed. DPS already occupies the main active-field slot.",
    };
  }

  const updatedMembers = members.map((m, idx) => {
    if (idx === targetMemberIndex) {
      return { ...m, fieldType: nextFieldType };
    }
    return m;
  });

  return { success: true, members: updatedMembers };
}

export type BuffTarget = "self" | "party" | "main-dps" | "enemy";

export type WeaponInstance = {
  /** Unique instance identifier e.g. "w-primary", "w-1723456789" */
  id: string;
  weaponId: string;
  weaponName?: string;
  weaponType?: string;
  weaponBaseAtk?: number;
  weaponLevel?: number;
  weaponAscension?: number;
  refinement: number;
  enabled: boolean;
  target?: BuffTarget;
  weaponEffects?: Effect[];
  effectState?: Record<string, EffectRuntimeState>;
  isPrimary?: boolean;
};

export type ArtifactInstance = {
  /** Unique instance identifier e.g. "art-1", "art-1723456789" */
  id: string;
  setId: string;
  setName?: string;
  bonus: "2pc" | "4pc";
  enabled: boolean;
  target?: BuffTarget;
  isPrimary?: boolean;
  buffs?: EditableBuff[];
};

export type TeamMember = {
  id: string;
  charId: string;
  charName: string;
  element: string;
  weaponType: string;
  weaponId: string;
  weaponName: string;
  weaponBaseAtk: number;
  /** Weapon level (1-90) */
  weaponLevel?: number;
  /** Weapon ascension phase (0-6) */
  weaponAscension?: number;
  /** Weapon refinement R1..R5 (1 = R1) — scales weapon passives. */
  refinement: number;
  /** Character level (1-100) — gates talent level cap */
  level?: number;
  /** Character ascension phase (0-6) */
  ascension?: number;
  /** Talent levels (NA, Skill, Burst) */
  talentLevels?: { na: number; skill: number; burst: number };
  /** Character base ATK at Lv90 (locked, from lunaris stats). */
  baseAtk: number;
  /** Per-constellation toggles C1..C6 (true = that con is ACTIVE). */
  cons: boolean[];
  /**
   * Five individual artifact pieces (flower/plume/sands/goblet/circlet),
   * each holding a set id ("" = empty). Set bonuses are auto-detected from
   * piece counts: 2+ same set → 2pc, 4+ → 4pc.
   */
  pieces: string[];
  /** Optional extra artifact rows (bug-stacking experiments, free-form). */
  artifacts: ArtifactSlot[];
  stats: TeamMemberStats;
  /** User-entered stat overrides (string form), matching main DPS statRaws. */
  statRaws?: Record<string, string>;
  /** buffId -> on/off for auto-computed kit/weapon/artifact buffs. */
  enabled: Record<string, boolean>;
  /** Free-form buffs the user added (catalog/custom). */
  buffs: EditableBuff[];
  /**
   * Parsed weapon passive effects (from the genshin-db pipeline) at the
   * member's current refinement. Included in memberBuffs as active rows so
   * team aggregation picks them up automatically.
   */
  weaponEffects?: Effect[];
  /**
   * Runtime combat-state for every effect row of this member: current stack
   * counts and named-state flags. Keyed by the ActiveBuff id (same id the UI
   * toggles), driven generically by each effect's stacks/condition metadata.
   */
  effectState?: Record<string, EffectRuntimeState>;
  /** Designates whether this slot is an optional/bench support (index >= 3) */
  isOptional?: boolean;
  /** Designates whether this member is explicitly marked as bench */
  isBench?: boolean;
  /** User-configured field classification ("onfield" | "offfield") */
  fieldType?: FieldType;
  /** Multi-weapon collection supporting simultaneous active weapon passives */
  weapons?: WeaponInstance[];
  /** Multi-artifact collection supporting simultaneous active artifact sets */
  artifactList?: ArtifactInstance[];
  /**
   * UI-only: whether the support card is in the "Done" (collapsed) state.
   * Persisted in save data so refresh restores the Done/Edit state.
   */
  collapsed?: boolean;
};

/** Get all weapons configured for a member (falls back to legacy single weapon) */
export function getMemberWeapons(m: TeamMember): WeaponInstance[] {
  if (m.weapons && m.weapons.length > 0) {
    return m.weapons;
  }
  if (!m.weaponId && !m.weaponName) return [];
  return [
    {
      id: "w-primary",
      weaponId: m.weaponId,
      weaponName: m.weaponName,
      weaponType: m.weaponType,
      weaponBaseAtk: m.weaponBaseAtk,
      weaponLevel: m.weaponLevel,
      weaponAscension: m.weaponAscension,
      refinement: m.refinement || 1,
      enabled: true,
      target: "self",
      weaponEffects: m.weaponEffects,
      effectState: m.effectState,
      isPrimary: true,
    },
  ];
}

/** Get all artifact configurations for a member */
export function getMemberArtifacts(m: TeamMember): ArtifactInstance[] {
  if (m.artifactList && m.artifactList.length > 0) {
    return m.artifactList;
  }
  if (m.artifacts && m.artifacts.length > 0) {
    return m.artifacts.map((a, idx) => ({
      id: `art-slot-${idx}`,
      setId: a.setId,
      bonus: a.bonus,
      enabled: a.on !== false,
      target: "self",
      isPrimary: idx === 0,
    }));
  }
  return [];
}

export type ActiveBuff = {
  id: string;
  name: string;
  source: EditableBuff["source"];
  desc: string;
  value: TeamBuffValue;
  scope: BuffScope;
  locked: boolean;
  /** Talent-level modifier the buff carries, if any (resolved with scope). */
  talentLv?: { talent: "na" | "skill" | "burst"; value: number; scope: BuffScope };
  /** Entity target that satisfies the trigger/condition ("enemy", "self", "party", "character") */
  conditionTarget?: "enemy" | "self" | "party" | "character";
  /** Entity target that receives the buff/debuff effect ("enemy", "self", "party", "active", "character") */
  effectTarget?: "enemy" | "self" | "party" | "active" | "character";
  /* ---- universal effect-state metadata (drives the generic UI) ---- */
  /** Stack model for this row (maxStacks=5 → UI renders 0..5 chips). */
  stacks?: EffectStackMeta;
  /** Current stack count resolved from the member's runtime state. */
  currentStacks?: number;
  /** Named-state / combat-state condition gating the value. */
  conditionInfo?: EffectConditionInfo;
  /** Whether the named state flag is currently active. */
  stateActive?: boolean;
  /** Selected note for The Widsith (recitative | aria | interlude | none) */
  widsithNote?: string;
  /** Recast window on the effect's trigger. */
  cooldown?: EffectCooldownInfo;
  /** Duration model incl. extensions / off-field pause. */
  durationInfo?: EffectDurationInfo;
  /** Short human-readable trigger ("Elemental Skill", "On hit"). */
  trigger?: string;
  /** How confidently the value/metadata match the source text. */
  parseStatus?: EffectParseStatus;
};

/* ---------------- Auto-computed support kits (convenience only) ---------------- */

export type TeamBuffDef = {
  id: string;
  name: string;
  source: "kit" | "constellation" | "weapon" | "artifact" | "food";
  desc: string;
  value:
    | TeamBuffValue
    | ((m: TeamMember) => TeamBuffValue);
  /** Entity target that satisfies the trigger/condition ("enemy", "self", "party", "character") */
  conditionTarget?: "enemy" | "self" | "party" | "character";
  /** Entity target that receives the buff/debuff effect ("enemy", "self", "party", "active", "character") */
  effectTarget?: "enemy" | "self" | "party" | "active" | "character";
  /** The constellation this buff comes from (C1..C6) — checked against m.cons. */
  fromCons?: number;
  weaponId?: string;
  /** In-game passive name (e.g. "Wolfish Tracker") — shown in the weapon UI. */
  passiveName?: string;
  /** Full in-game passive description with all conditions / durations. */
  passiveText?: string;
  artifactSet?: string;
  artifactBonus?: "4pc" | "2pc";
  /** team = applies to the DPS · self = holder only. Defaults to "team". */
  scope?: BuffScope;
  /** R1→R5 scaling for weapon passives (linear interpolation between). */
  refine?: { r1: TeamBuffValue; r5: TeamBuffValue };
  /** A passive/constellation that ALSO deals damage — becomes its own damage
      row (e.g. Arlecchino C2 Balemoon Bloodfire 900% ATK). Only shown when the
      buff is active and the source is for the main DPS. */
  procDmg?: { label: string; mult: number };
  /** Generic talent-level modifier (e.g. Tartaglia's "Master of Weaponry":
      +1 Normal Attack for the party). Reads "na" | "skill" | "burst",
      adds `value` levels to the target's manual talent. Party-scope modifiers
      apply everywhere; self/team ones only to the holder's own damage. */
  talentLv?: { talent: "na" | "skill" | "burst"; value: number; scope?: BuffScope };
  /* ---- universal effect-state metadata (same model as Effect) ---- */
  stacks?: EffectStackMeta;
  conditionInfo?: EffectConditionInfo;
  cooldown?: EffectCooldownInfo;
  durationInfo?: EffectDurationInfo;
  trigger?: string;
  parseStatus?: EffectParseStatus;
};

/** Default 1-star weapon base ATK (Lv1 = 23, Lv90 = 185). */
export const DEFAULT_1STAR_BASE_ATK = 23;
export const DEFAULT_1STAR_BASE_ATK_LV90 = 185;

/** Default 1-star weapon names by weapon type. */
export const DEFAULT_WEAPONS: Record<string, string> = {
  Sword: "Dull Blade",
  Claymore: "Waster Greatsword",
  Polearm: "Beginner's Protector",
  Catalyst: "Apprentice's Notes",
  Bow: "Hunter's Bow",
};

/** Find a default 1-star weapon for the given weapon type from a weapons list. */
export function findDefaultWeapon(
  weapons: { id: string; name: string; type: string; rarity: number; baseAtk: number }[],
  weaponType: string
): { id: string; name: string; baseAtk: number } | null {
  const defaultName = DEFAULT_WEAPONS[weaponType] || "Dull Blade";
  const w = weapons.find((x) => x.name.toLowerCase() === defaultName.toLowerCase() && x.type.toLowerCase() === weaponType.toLowerCase());
  if (w) return { id: w.id, name: w.name, baseAtk: w.baseAtk };
  // Fallback: find any 1-star weapon of the correct type
  const fallback = weapons.find((x) => x.rarity === 1 && x.type.toLowerCase() === weaponType.toLowerCase());
  if (fallback) return { id: fallback.id, name: fallback.name, baseAtk: fallback.baseAtk };
  return { id: "1-star-default", name: defaultName, baseAtk: DEFAULT_1STAR_BASE_ATK_LV90 };
}

/** Effective weapon base ATK: the picked weapon, or a 1★ default when empty. */
export function memberWeaponBaseAtk(m: TeamMember): number {
  return m.weaponBaseAtk > 0 ? m.weaponBaseAtk : DEFAULT_1STAR_BASE_ATK_LV90;
}

/** Effective Lv90 base ATK (character + weapon). */
export function memberBaseAtk(m: TeamMember): number {
  return m.baseAtk + memberWeaponBaseAtk(m);
}

/** Normalise a weapon id/name to a kebab slug for fuzzy matching. */
function slugOf(s: string | undefined | null): string {
  if (!s) return "";
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** True when a weapon-passive def belongs to this member's announced weapon —
 *  matches either the slug id or a slugified name, so tiny id drift between
 *  sources can't block the passive from showing up. */
export function weaponPassiveMatches(
  def: TeamBuffDef,
  m: { weaponId?: string; weaponName?: string }
): boolean {
  if (!def.weaponId) return false;
  const target = slugOf(def.weaponId);
  if (!target) return false;
  const memberId = slugOf(m.weaponId);
  const memberName = slugOf(m.weaponName);
  return (
    memberId === target ||
    memberName === target ||
    slugOf(def.name) === memberId ||
    slugOf(def.name) === memberName
  );
}

export const BENNETT_BURST_SCALING: Record<number, number> = {
  1: 0.56,
  2: 0.602,
  3: 0.644,
  4: 0.70,
  5: 0.742,
  6: 0.784,
  7: 0.84,
  8: 0.896,
  9: 0.952,
  10: 1.008,
  11: 1.064,
  12: 1.12,
  13: 1.19,
  14: 1.26,
  15: 1.33,
};

export const SARA_SKILL_SCALING: Record<number, number> = {
  1: 0.429,
  2: 0.462,
  3: 0.494,
  4: 0.537,
  5: 0.569,
  6: 0.601,
  7: 0.644,
  8: 0.687,
  9: 0.73,
  10: 0.773,
  11: 0.816,
  12: 0.86,
  13: 0.913,
  14: 0.967,
  15: 1.02,
};

export const SUPPORT_KITS: Record<string, TeamBuffDef[]> = {
  Lisa: [
    {
      id: "lisa-a4",
      name: "Lisa A4 (Static Electricity Field)",
      source: "kit",
      desc: "Opponents hit by Lightning Rose have their DEF decreased by 15% for 10s",
      value: { defShred: 15 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      trigger: "Lightning Rose hit",
      durationInfo: { seconds: 10 },
      parseStatus: "manually_verified",
    },
    {
      id: "lisa-c2",
      name: "Lisa C2 (Electromagnetic Field)",
      source: "constellation",
      fromCons: 2,
      desc: "+25% DEF and increased resistance to interruption while casting Violet Arc",
      value: { defPct: 25 },
      scope: "self",
    },
  ],
  Klee: [
    {
      id: "klee-c2",
      name: "Klee C2 (Explosive Frags)",
      source: "constellation",
      fromCons: 2,
      desc: "Being hit by Jumpy Dumpty's mines decreases opponents' DEF by 23% for 10s",
      value: { defShred: 23 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      trigger: "Jumpy Dumpty Mine hit",
      durationInfo: { seconds: 10 },
      parseStatus: "manually_verified",
    },
    {
      id: "klee-c6",
      name: "Klee C6 (Blazing Delight)",
      source: "constellation",
      fromCons: 6,
      desc: "+10% Pyro DMG Bonus to all party members for 25s after using Sparks 'n' Splash",
      value: { dmgBonusPyro: 10 },
      scope: "team",
      durationInfo: { seconds: 25 },
    },
  ],
  "Kamisato Ayaka": [
    {
      id: "ayaka-c4",
      name: "Ayaka C4 (Ebb and Flow)",
      source: "constellation",
      fromCons: 4,
      desc: "Opponents who take DMG from Kamisato Art: Soumetsu have their DEF decreased by 30% for 6s",
      value: { defShred: 30 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      trigger: "Kamisato Art: Soumetsu hit",
      durationInfo: { seconds: 6 },
      parseStatus: "manually_verified",
    },
    {
      id: "ayaka-a4",
      name: "Ayaka A4 (Kanten Senmyou Blessing)",
      source: "kit",
      desc: "+18% Cryo DMG Bonus for 10s after applying Cryo with Kamisato Art: Senho",
      value: { dmgBonusCryo: 18 },
      scope: "self",
      durationInfo: { seconds: 10 },
    },
  ],
  Ayaka: [
    {
      id: "ayaka-c4",
      name: "Ayaka C4 (Ebb and Flow)",
      source: "constellation",
      fromCons: 4,
      desc: "Opponents who take DMG from Kamisato Art: Soumetsu have their DEF decreased by 30% for 6s",
      value: { defShred: 30 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      trigger: "Kamisato Art: Soumetsu hit",
      durationInfo: { seconds: 6 },
      parseStatus: "manually_verified",
    },
    {
      id: "ayaka-a4",
      name: "Ayaka A4 (Kanten Senmyou Blessing)",
      source: "kit",
      desc: "+18% Cryo DMG Bonus for 10s after applying Cryo with Kamisato Art: Senho",
      value: { dmgBonusCryo: 18 },
      scope: "self",
      durationInfo: { seconds: 10 },
    },
  ],
  Razor: [
    {
      id: "razor-c4",
      name: "Razor C4 (Bite)",
      source: "constellation",
      fromCons: 4,
      desc: "When casting Claw and Thunder, opponents hit will have their DEF decreased by 15% for 7s",
      value: { defShred: 15 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      trigger: "Claw and Thunder hit",
      durationInfo: { seconds: 7 },
      parseStatus: "manually_verified",
    },
  ],
  "Yae Miko": [
    {
      id: "yae-c4",
      name: "Yae Miko C4 (Sakura Channeling)",
      source: "constellation",
      fromCons: 4,
      desc: "When Sesshou Sakura lightning strikes opponents, party gains +20% Electro DMG Bonus for 5s",
      value: { dmgBonusElectro: 20 },
      scope: "team",
      durationInfo: { seconds: 5 },
    },
  ],
  "Raiden Shogun": [
    {
      id: "raiden-q",
      name: "Raiden Burst (Eye of Stormy Judgment)",
      source: "kit",
      desc: "+0.3% Burst DMG per energy cost (approx +24% for 80 Energy Burst)",
      value: { dmgBonus: 24 },
      scope: "team",
    },
    {
      id: "raiden-c4",
      name: "Raiden C4 (Pledge of Propriety)",
      source: "constellation",
      fromCons: 4,
      desc: "+30% ATK to party members (excluding Raiden) for 10s after Musou Isshin expires",
      value: { atkPct: 30 },
      scope: "team",
      durationInfo: { seconds: 10 },
    },
  ],
  Jean: [
    {
      id: "jean-c4",
      name: "Jean C4 (Kingdom of Dandelion)",
      source: "constellation",
      fromCons: 4,
      desc: "Within the Dandelion Field created by Dandelion Breeze, all opponents have their Anemo RES decreased by 40%",
      value: { resShred: 40 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      trigger: "Dandelion Field",
    },
  ],
  Venti: [
    {
      id: "venti-c2",
      name: "Venti C2 (Breeze of Reminiscence)",
      source: "constellation",
      fromCons: 2,
      desc: "Skyward Sonnet decreases opponents' Anemo and Physical RES by 24% for 10s",
      value: { resShred: 24, resShredPhys: 24 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 10 },
    },
    {
      id: "venti-c6",
      name: "Venti C6 (Storm of Defiance)",
      source: "constellation",
      fromCons: 6,
      desc: "Targets who take DMG from Wind's Grand Ode have their Anemo RES decreased by 20%",
      value: { resShred: 20 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
    },
  ],
  Ganyu: [
    {
      id: "ganyu-a4",
      name: "Ganyu A4 (Harmony between Heaven and Earth)",
      source: "kit",
      desc: "Celestial Shower grants a 20% Cryo DMG Bonus to active party members in the AoE",
      value: { dmgBonusCryo: 20 },
      scope: "team",
    },
    {
      id: "ganyu-c1",
      name: "Ganyu C1 (Dew-Drinker)",
      source: "constellation",
      fromCons: 1,
      desc: "Taking DMG from Frostflake Arrow decreases opponents' Cryo RES by 15% for 6s",
      value: { resShred: 15 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 6 },
    },
    {
      id: "ganyu-c4",
      name: "Ganyu C4 (Westward Sojourn)",
      source: "constellation",
      fromCons: 4,
      desc: "Opponents within the AoE of Celestial Shower take up to +25% increased DMG",
      value: { dmgBonus: 25 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
    },
  ],
  Eula: [
    {
      id: "eula-e",
      name: "Eula Skill (Grimheart Shred)",
      source: "kit",
      desc: "Hold Skill decreases nearby opponents' Physical RES and Cryo RES by 25% for 7s",
      value: { resShred: 25, resShredPhys: 25 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 7 },
    },
  ],
  "Kamisato Ayato": [
    {
      id: "ayato-q",
      name: "Ayato Burst (Kamisato Art: Suiyuu)",
      source: "kit",
      desc: "Increases the Normal Attack DMG of characters within the field by 20%",
      value: { dmgBonus: 20 },
      scope: "team",
    },
  ],
  Ayato: [
    {
      id: "ayato-q",
      name: "Ayato Burst (Kamisato Art: Suiyuu)",
      source: "kit",
      desc: "Increases the Normal Attack DMG of characters within the field by 20%",
      value: { dmgBonus: 20 },
      scope: "team",
    },
  ],
  Yoimiya: [
    {
      id: "yoimiya-a4",
      name: "Yoimiya A4 (Summer Night's Dawn)",
      source: "kit",
      desc: "Using Ryuukin Saxifrage causes nearby party members to gain a 10% to 20% ATK increase for 15s",
      value: { atkPct: 20 },
      scope: "team",
      durationInfo: { seconds: 15 },
    },
  ],
  Chongyun: [
    {
      id: "chongyun-a4",
      name: "Chongyun A4 (Rimechaser Blade)",
      source: "kit",
      desc: "When the field expires, the summoned spirit blade decreases opponents' Cryo RES by 10% for 8s",
      value: { resShred: 10 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 8 },
    },
  ],
  Baizhu: [
    {
      id: "baizhu-a4",
      name: "Baizhu A4 (All Things Are of the Earth)",
      source: "kit",
      desc: "Characters healed by Seamless Shield gain +100% Burning/Bloom/Hyperbloom/Burgeon and +40% Aggravate/Spread DMG (at 50k HP)",
      value: { reactionBonus: 40 },
      scope: "team",
    },
  ],
  Emilie: [
    {
      id: "emilie-c2",
      name: "Emilie C2 (Lakelight Infusion)",
      source: "constellation",
      fromCons: 2,
      desc: "When Cleardew Cologne or Lumidouce Case hits opponents, their Dendro RES is decreased by 30% for 10s",
      value: { resShred: 30 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 10 },
    },
  ],
  Kinich: [
    {
      id: "kinich-c2",
      name: "Kinich C2 (Tiger Beetle's Palm)",
      source: "constellation",
      fromCons: 2,
      desc: "Scalespiker Cannon decreases hit opponents' Dendro RES by 30% for 6s",
      value: { resShred: 30 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 6 },
    },
  ],
  Kachina: [
    {
      id: "kachina-c2",
      name: "Kachina C2 (Never Give Up)",
      source: "constellation",
      fromCons: 2,
      desc: "+20% Geo DMG Bonus",
      value: { dmgBonusGeo: 20 },
      scope: "self",
    },
    {
      id: "kachina-c4",
      name: "Kachina C4 (More Foes, More Caution)",
      source: "constellation",
      fromCons: 4,
      desc: "+20% DEF to party members in Turbo Twirly field",
      value: { defPct: 20 },
      scope: "team",
    },
  ],
  Xinyan: [
    {
      id: "xinyan-a4",
      name: "Xinyan A4 (Now That's Rock 'N' Roll)",
      source: "kit",
      desc: "+15% Physical DMG Bonus while protected by Sweeping Fervor shield",
      value: { dmgBonusPhys: 15 },
      scope: "team",
    },
    {
      id: "xinyan-c4",
      name: "Xinyan C4 (Wildfire Rhythm)",
      source: "constellation",
      fromCons: 4,
      desc: "Sweeping Fervor swing decreases opponents' Physical RES by 15% for 12s",
      value: { resShredPhys: 15 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 12 },
    },
  ],
  Aloy: [
    {
      id: "aloy-a4",
      name: "Aloy A4 (Strong Strike)",
      source: "kit",
      desc: "+8% ATK to party members for 10s when Coil stacks are gained",
      value: { atkPct: 8 },
      scope: "team",
      durationInfo: { seconds: 10 },
    },
  ],
  Ororon: [
    {
      id: "ororon-c2",
      name: "Ororon C2 (Hidden in the Night Shadow)",
      source: "constellation",
      fromCons: 2,
      desc: "+12% Electro DMG Bonus",
      value: { dmgBonusElectro: 12 },
      scope: "self",
    },
    {
      id: "ororon-c6",
      name: "Ororon C6 (Ode to the Deep Skies)",
      source: "constellation",
      fromCons: 6,
      desc: "+30% ATK for 9s to active character (3 stacks)",
      value: { atkPct: 30 },
      scope: "team",
      durationInfo: { seconds: 9 },
    },
  ],
  Mavuika: [
    {
      id: "mavuika-a1",
      name: "Mavuika A1 (Gift of Flaming Flowers)",
      source: "kit",
      desc: "+30% ATK for 10s after a Nightsoul Burst nearby",
      value: { atkPct: 30 },
    },
    {
      id: "mavuika-a4",
      name: "Mavuika A4 (Kiongozi)",
      source: "kit",
      desc: "+40% DMG to the active member (max Fighting Spirit)",
      value: { dmgBonus: 40 },
    },
    {
      id: "mavuika-c2",
      name: "Mavuika C2 (The Ashen Price)",
      source: "constellation",
      fromCons: 2,
      desc: "-20% enemy DEF (Ring) · +200 Base ATK · +60%/90%/120% ATK on NA/CA/Burst",
      value: { defShred: 20, atkFlat: 200 },
      conditionTarget: "enemy",
      effectTarget: "enemy",
    },
  ],
  Citlali: [
    {
      id: "citlali-a4",
      name: "Citlali A4 (Dawn Skies Unleashed)",
      source: "kit",
      desc: "Triggering Frozen or Melt decreases opponents' Cryo & Pyro RES by 20% for 12s",
      value: { resShred: 20 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      trigger: "Frozen or Melt",
      durationInfo: { seconds: 12 },
    },
    {
      id: "citlali-c1",
      name: "Citlali C1 (Night Wings in Flight)",
      source: "constellation",
      fromCons: 1,
      desc: "Grants flat DMG bonus based on 200% of Citlali's EM to NA/CA/Plunge/Skill/Burst",
      value: (m) => ({
        atkFlat: Math.round((m.stats.em || 0) * 2),
      }),
      scope: "team",
    },
    {
      id: "citlali-c2",
      name: "Citlali C2 (Serene Nightshade)",
      source: "constellation",
      fromCons: 2,
      desc: "+250 EM to party members shielded by Opal Shield & −20% additional Cryo & Pyro RES",
      value: { em: 250, resShred: 20 },
      scope: "team",
    },
    {
      id: "citlali-c6",
      name: "Citlali C6 (Spirit Vessel)",
      source: "constellation",
      fromCons: 6,
      desc: "+40% Cryo & Pyro DMG Bonus to party members protected by Opal Shield",
      value: { dmgBonusPyro: 40, dmgBonusCryo: 40 },
      scope: "team",
    },
  ],
  Xilonen: [
    {
      id: "xilonen-a4",
      name: "Xilonen A4 (Netherworld's Rhythm)",
      source: "kit",
      desc: "Source Samples reduce opponents' Elemental RES (matching party elements) by 36% for 15s",
      value: { resShred: 36 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 15 },
    },
    {
      id: "xilonen-c2",
      name: "Xilonen C2 (Chiucue: Sinuous Steps)",
      source: "constellation",
      fromCons: 2,
      desc: "+45% ATK (Pyro) / +60% CRIT DMG (Cryo) / +45% Max HP (Hydro) / +50% DMG (Geo) to party",
      value: { atkPct: 45, critDmg: 60, dmgBonusGeo: 50 },
      scope: "team",
    },
  ],
  Arlecchino: [
    {
      id: "arle-c4",
      name: "Arlecchino A4 (Cinders)",
      source: "kit",
      desc: "+40% Pyro DMG Bonus (cannot be healed in combat)",
      value: { dmgBonusPyro: 40 },
    },
    {
      id: "arle-c2",
      name: "Arlecchino C2 (Balemoon Bloodfire)",
      source: "constellation",
      fromCons: 2,
      desc: "+900% ATK AoE proc · +20% all RES",
      value: {},
      procDmg: { label: "Balemoon Bloodfire (C2)", mult: 900 },
    },
    {
      id: "arle-c6",
      name: "Arlecchino C6",
      source: "constellation",
      fromCons: 6,
      desc: "+10% CR · +70% CDMG after using her Skill",
      value: { critRate: 10, critDmg: 70 },
    },
  ],
  Bennett: [
    {
      id: "bennett-q",
      name: "Bennett Burst (Inspiration Field)",
      source: "kit",
      desc: "Grants Flat ATK based on Bennett's Base ATK (Character + Weapon) scaling by Burst Talent Lv and +20% from C1",
      value: (m) => {
        const rawBurstLv = m.talentLevels?.burst ?? 10;
        const effBurstLv = rawBurstLv + (m.cons[4] ? 3 : 0);
        const baseRatio = BENNETT_BURST_SCALING[Math.min(15, Math.max(1, effBurstLv))] ?? 1.008;
        const c1Bonus = m.cons[0] ? 0.20 : 0;
        const totalRatio = baseRatio + c1Bonus;
        const bAtk = memberBaseAtk(m);
        return {
          atkFlat: Math.round(bAtk * totalRatio),
        };
      },
    },
    {
      id: "bennett-c6",
      name: "Bennett C6 (Fire Ventures with Me)",
      source: "constellation",
      fromCons: 6,
      desc: "+15% Pyro DMG Bonus to Sword, Claymore, Polearm characters in field",
      value: { dmgBonusPyro: 15 },
    },
  ],
  Sara: [
    {
      id: "sara-e",
      name: "Kujou Sara Tengu Juurai (Tengu Stormcall)",
      source: "kit",
      desc: "Grants Flat ATK based on Kujou Sara's Base ATK (Character + Weapon) scaling by Skill Talent Lv",
      value: (m) => {
        const rawSkillLv = m.talentLevels?.skill ?? 10;
        const effSkillLv = rawSkillLv + (m.cons[4] ? 3 : 0);
        const ratio = SARA_SKILL_SCALING[Math.min(15, Math.max(1, effSkillLv))] ?? 0.773;
        const bAtk = memberBaseAtk(m);
        return {
          atkFlat: Math.round(bAtk * ratio),
        };
      },
    },
    {
      id: "sara-c6",
      name: "Kujou Sara C6 (Sin of Pride)",
      source: "constellation",
      fromCons: 6,
      desc: "+60% Electro CRIT DMG to characters with Tengu Juurai buff",
      value: { critDmg: 60 },
    },
  ],
  "Kujou Sara": [
    {
      id: "sara-e",
      name: "Kujou Sara Tengu Juurai (Tengu Stormcall)",
      source: "kit",
      desc: "Grants Flat ATK based on Kujou Sara's Base ATK (Character + Weapon) scaling by Skill Talent Lv",
      value: (m) => {
        const rawSkillLv = m.talentLevels?.skill ?? 10;
        const effSkillLv = rawSkillLv + (m.cons[4] ? 3 : 0);
        const ratio = SARA_SKILL_SCALING[Math.min(15, Math.max(1, effSkillLv))] ?? 0.773;
        const bAtk = memberBaseAtk(m);
        return {
          atkFlat: Math.round(bAtk * ratio),
        };
      },
    },
    {
      id: "sara-c6",
      name: "Kujou Sara C6 (Sin of Pride)",
      source: "constellation",
      fromCons: 6,
      desc: "+60% Electro CRIT DMG to characters with Tengu Juurai buff",
      value: { critDmg: 60 },
    },
  ],
  Kazuha: [
    {
      id: "kazuha-a4",
      name: "Kazuha A4 (Poetics of Fuubutsu)",
      source: "kit",
      desc: "+0.04% Elemental DMG per EM point upon Swirl",
      value: (m) => ({ dmgBonus: Number(((m.stats.em || 0) * 0.04).toFixed(1)) }),
    },
    {
      id: "kazuha-c2",
      name: "Kazuha C2 (Yamaarashi Tailwind)",
      source: "constellation",
      fromCons: 2,
      desc: "+200 EM to active character in Autumn's Whirlwind field",
      value: { em: 200 },
    },
  ],
  Sucrose: [
    {
      id: "sucrose-a1",
      name: "Sucrose A1 (Catalyst Conversion)",
      source: "kit",
      desc: "When Swirl is triggered, all nearby party members of matching element gain 50 EM for 8s",
      value: { em: 50 },
      scope: "team",
      durationInfo: { seconds: 8 },
      trigger: "Swirl Reaction",
    },
    {
      id: "sucrose-a4",
      name: "Sucrose A4 (Mollis Favonius)",
      source: "kit",
      desc: "When Astable Anemohypostasis Creation or Forbidden Creation hits, grants nearby party members EM equal to 20% of Sucrose's EM for 8s",
      value: (m) => {
        // Reads Sucrose's total EM from stats/statRaws
        const totalEm = m.stats?.em ?? (parseFloat(m.statRaws?.em || "") || 830);
        return { em: Math.round(totalEm * 0.20) };
      },
      scope: "team",
      durationInfo: { seconds: 8 },
      trigger: "Skill or Burst Hit",
    },
    {
      id: "sucrose-c6",
      name: "Sucrose C6 (Chaotic Entropy)",
      source: "constellation",
      fromCons: 6,
      desc: "+20% Elemental DMG Bonus for absorbed element during Burst",
      value: { dmgBonusPyro: 20, dmgBonusHydro: 20, dmgBonusCryo: 20, dmgBonusElectro: 20 },
      scope: "team",
    },
  ],
  Nahida: [
    {
      id: "nahida-a1",
      name: "Nahida A1 (Compassion Illuminating)",
      source: "kit",
      desc: "Shrine of Maya grants the active character in the field 25% of the highest EM in the active party (up to 250 EM)",
      value: (m) => ({ em: Math.min(250, Math.round((m.stats.em || 0) * 0.25)) }),
      scope: "active",
      conditionTarget: "character",
      trigger: "Shrine of Maya Active Field",
    },
    {
      id: "nahida-c2",
      name: "Nahida C2 (The Root of All Fullness)",
      source: "constellation",
      fromCons: 2,
      desc: "Opponents affected by Seeds of Skandha triggered by Quicken, Aggravate, Spread have their DEF decreased by 30% for 8s",
      value: { defShred: 30 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 8 },
      trigger: "Quicken/Aggravate/Spread",
    },
  ],
  Zhongli: [
    {
      id: "zhongli-shield",
      name: "Zhongli Shield (Dominance of Earth)",
      source: "kit",
      desc: "−20% All Elemental and Physical RES (Jade Shield)",
      value: { resShred: 20, resShredPhys: 20 },
      conditionTarget: "enemy",
      effectTarget: "enemy",
    },
  ],
  Mona: [
    {
      id: "mona-omen",
      name: "Mona Omen (Stellaris Phantasm)",
      source: "kit",
      desc: "+60% DMG Bonus for 5s (Talent 10)",
      value: { dmgBonus: 60 },
      durationInfo: { seconds: 5 },
      trigger: "Omen Bubble",
    },
  ],
  Chevreuse: [
    {
      id: "chevreuse-a1",
      name: "Chevreuse A1 (Vanguard's Coordinated Tactics)",
      source: "kit",
      desc: "When all party members are Pyro and Electro, triggering Overloaded decreases opponents' Pyro & Electro RES by 40% for 6s",
      value: { resShred: 40 },
      scope: "team",
      conditionTarget: "enemy",
      effectTarget: "enemy",
      trigger: "Overloaded Reaction",
      durationInfo: { seconds: 6 },
    },
    {
      id: "chevreuse-a4",
      name: "Chevreuse A4 (Vertical Force Coordination)",
      source: "kit",
      desc: "After firing an Overcharged Ball, party members gain +1% ATK per 1000 Max HP of Chevreuse for 30s (max +40% ATK at 40k HP)",
      value: (m) => {
        const hp = m.stats?.hp ?? (parseFloat(m.statRaws?.hp || "") || 40000);
        const atkBonus = Math.min(40, Math.round(hp / 1000));
        return { atkPct: atkBonus };
      },
      scope: "team",
      durationInfo: { seconds: 30 },
    },
    {
      id: "chevreuse-c6",
      name: "Chevreuse C6 (In Pursuit of Ending Evil)",
      source: "constellation",
      fromCons: 6,
      desc: "Healing increases party Pyro & Electro DMG Bonus by +20% per stack, stacking up to 3 times (+60% DMG)",
      value: { dmgBonusPyro: 60, dmgBonusElectro: 60 },
      scope: "team",
    },
  ],
  Furina: [
    {
      id: "furina-q",
      name: "Furina Burst (Let the People Rejoice)",
      source: "kit",
      desc: "+0.25% DMG Bonus per Fanfare stack (max 75% at 300 / 100% at 400 with C1)",
      value: (m) => {
        // Fanfare stacks: 300 default (400 at C1). Independent of EM.
        const cap = m.cons[0] ? 400 : 300;
        return { dmgBonus: Number((cap * 0.25).toFixed(1)) };
      },
      scope: "team",
    },
    {
      id: "furina-c2",
      name: "Furina C2 (A Woman Adapts)",
      source: "constellation",
      fromCons: 2,
      desc: "Fanfare overflow increases Furina's own Max HP by up to 140%",
      value: { hpPct: 140 },
      scope: "self",
    },
  ],
  Escoffier: [
    {
      id: "escoffier-a4",
      name: "Escoffier A4",
      source: "kit",
      desc: "−55% Hydro / Cryo RES (4 allies)",
      value: { resShred: 55 },
      conditionTarget: "enemy",
      effectTarget: "enemy",
    },
    {
      id: "escoffier-c1",
      name: "Escoffier C1",
      source: "constellation",
      fromCons: 1,
      desc: "+60% Cryo CRIT DMG (all-Hydro/Cryo team)",
      value: { critDmg: 60 },
    },
  ],
  Shenhe: [
    {
      id: "shenhe-a4",
      name: "Shenhe A4",
      source: "kit",
      desc: "+15% DMG (NA/E or CA/B)",
      value: { dmgBonus: 15 },
    },
    {
      id: "shenhe-c2",
      name: "Shenhe C2",
      source: "constellation",
      fromCons: 2,
      desc: "+15% Cryo CRIT DMG in field",
      value: { critDmg: 15 },
    },
  ],
  Mika: [
    {
      id: "mika-c6",
      name: "Mika C6",
      source: "constellation",
      fromCons: 6,
      desc: "+60% Physical CRIT DMG",
      value: { critDmg: 60 },
    },
  ],
  Rosaria: [
    {
      id: "rosaria-a4",
      name: "Rosaria A4",
      source: "kit",
      desc: "+15% Crit Rate share (cap 100% CR)",
      value: { critRate: 15 },
    },
  ],
  Diona: [
    {
      id: "diona-c6",
      name: "Diona C6",
      source: "constellation",
      fromCons: 6,
      desc: "+200 EM in field",
      value: { em: 200 },
    },
  ],
  Xiangling: [
    {
      id: "xiangling-c6",
      name: "Xiangling C6",
      source: "constellation",
      fromCons: 6,
      desc: "+15% Pyro DMG Bonus",
      value: { dmgBonusPyro: 15 },
    },
  ],
  Yelan: [
    {
      id: "yelan-a4",
      name: "Yelan A4",
      source: "kit",
      desc: "Ramping DMG bonus up to +50%",
      value: { dmgBonus: 50 },
    },
  ],
  Raiden: [
    {
      id: "raiden-q",
      name: "Raiden Burst (ER Share)",
      source: "kit",
      desc: "Energy Recharge → burst DMG (approx +25% at 250% ER)",
      value: { dmgBonus: 25 },
    },
    {
      id: "raiden-c4",
      name: "Raiden C4 (Pledge of Propriety)",
      source: "constellation",
      fromCons: 4,
      desc: "+30% ATK to party members (excluding Raiden) for 10s after Musou Isshin expires",
      value: { atkPct: 30 },
      scope: "team",
      durationInfo: { seconds: 10 },
    },
  ],
  Faruzan: [
    {
      id: "faruzan-burst",
      name: "Faruzan Burst",
      source: "kit",
      desc: "+30% Anemo DMG Bonus (party, Talent 10)",
      value: { dmgBonus: 30 },
    },
    {
      id: "faruzan-c6",
      name: "Faruzan C6",
      source: "constellation",
      fromCons: 6,
      desc: "+40% Anemo CRIT DMG",
      value: { critDmg: 40 },
    },
  ],
  Gorou: [
    {
      id: "gorou-burst",
      name: "Gorou Burst",
      source: "kit",
      desc: "+15% Geo DMG Bonus (party, Talent 10)",
      value: { dmgBonus: 15 },
    },
    {
      id: "gorou-c6",
      name: "Gorou C6",
      source: "constellation",
      fromCons: 6,
      desc: "+25% Geo CRIT DMG (3-Geo team)",
      value: { critDmg: 25 },
    },
  ],
  Albedo: [
    {
      id: "albedo-a4",
      name: "Albedo A4",
      source: "kit",
      desc: "+125 EM to party for 10s (skill hit)",
      value: { em: 125 },
      durationInfo: { seconds: 10 },
    },
  ],
  Beidou: [
    {
      id: "beidou-c6",
      name: "Beidou C6",
      source: "constellation",
      fromCons: 6,
      desc: "−15% Electro RES for 10s",
      value: { resShred: 15 },
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 10 },
    },
  ],
  Xingqiu: [
    {
      id: "xingqiu-c2",
      name: "Xingqiu C2",
      source: "constellation",
      fromCons: 2,
      desc: "−15% Hydro RES for 4s",
      value: { resShred: 15 },
      conditionTarget: "enemy",
      effectTarget: "enemy",
      durationInfo: { seconds: 4 },
    },
  ],
  "Yun Jin": [
    {
      id: "yunjin-burst",
      name: "Yun Jin Burst",
      source: "kit",
      desc: "Normal-Attack DMG bonus (DEF-scaling; approx +30%)",
      value: { dmgBonus: 30 },
    },
  ],
  Tartaglia: [
    {
      id: "tartaglia-master-of-weaponry",
      name: "Master of Weaponry",
      source: "kit",
      desc: "Tartaglia passive: +1 Normal Attack Talent Level for the whole party.",
      value: {},
      talentLv: { talent: "na", value: 1, scope: "party" },
    },
  ],
};

export const CHARACTER_BUFF_CATALOG = SUPPORT_KITS;

/* ---------------- Artifact sets (all 61, with team-relevant buff values) ---------------- */

export type ArtifactPieceDef = {
  desc: string;
  value?: TeamBuffValue;
  scope: BuffScope;
  stacks?: EffectStackMeta;
  conditionInfo?: EffectConditionInfo;
  cooldown?: EffectCooldownInfo;
  durationInfo?: EffectDurationInfo;
  trigger?: string;
};

export type ArtifactSetDef = {
  id: string;
  name: string;
  rarity: number;
  /** Icon from the DB (enka CDN relic icon). */
  icon: string;
  set2pc: ArtifactPieceDef;
  set4pc: ArtifactPieceDef;
};

export const ARTIFACT_SETS: ArtifactSetDef[] = [
  { id: "a-day-carved-from-rising-winds", name: "A Day Carved From Rising Winds", rarity: 5, icon: "UI_RelicIcon_15044_1",
    set2pc: { desc: "ATK +18%", value: { atkPct: 18 }, scope: "self" },
    set4pc: { desc: "+25% ATK for 6s on any hit (off-field ok); +20% CRIT Rate if Witch's Homework", value: { atkPct: 25, critRate: 20 }, scope: "self" } },
  { id: "adventurer", name: "Adventurer", rarity: 3, icon: "UI_RelicIcon_10010_1",
    set2pc: { desc: "Max HP +1000", value: undefined, scope: "self" },
    set4pc: { desc: "Opening a chest heals 30% Max HP", value: undefined, scope: "self" } },
  { id: "archaic-petra", name: "Archaic Petra", rarity: 5, icon: "UI_RelicIcon_15014_1",
    set2pc: { desc: "Geo DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "On Crystallize shard pickup, party gains +35% elemental DMG for 10s", value: { dmgBonus: 35 }, scope: "team", durationInfo: { seconds: 10 }, trigger: "Crystallize Shard" } },
  { id: "aubade-of-morningstar-and-moon", name: "Aubade of Morningstar and Moon", rarity: 5, icon: "UI_RelicIcon_15055_1",
    set2pc: { desc: "EM +80", value: undefined, scope: "self" },
    set4pc: { desc: "Off-field: Lunar Reaction DMG +20% (+40% at Ascendant Gleam)", value: undefined, scope: "self" } },
  { id: "berserker", name: "Berserker", rarity: 4, icon: "UI_RelicIcon_10005_1",
    set2pc: { desc: "CRIT Rate +12%", value: undefined, scope: "self" },
    set4pc: { desc: "CRIT Rate +24% when HP < 70%", value: undefined, scope: "self" } },
  { id: "blizzard-strayer", name: "Blizzard Strayer", rarity: 5, icon: "UI_RelicIcon_14001_1",
    set2pc: { desc: "Cryo DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "CRIT Rate +20% vs Cryo (+40% vs Frozen)", value: undefined, scope: "self" } },
  { id: "bloodstained-chivalry", name: "Bloodstained Chivalry", rarity: 5, icon: "UI_RelicIcon_15016_1",
    set2pc: { desc: "Physical DMG +25%", value: undefined, scope: "self" },
    set4pc: { desc: "After killing an opponent: +50% Charged Attack DMG for 10s", value: undefined, scope: "self" } },
  { id: "brave-heart", name: "Brave Heart", rarity: 4, icon: "UI_RelicIcon_10004_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "+30% DMG vs enemies above 50% HP", value: undefined, scope: "self" } },
  { id: "celestial-gift", name: "Celestial Gift", rarity: 5, icon: "UI_RelicIcon_15049_1",
    set2pc: { desc: "Energy Recharge +20%", value: undefined, scope: "self" },
    set4pc: { desc: "After Elemental Skill: nearby party members gain +20% elemental DMG (off-field ok; +40% with Hexerei)", value: { dmgBonus: 20 }, scope: "team" } },
  { id: "crimson-witch-of-flames", name: "Crimson Witch of Flames", rarity: 5, icon: "UI_RelicIcon_15023_1",
    set2pc: { desc: "Pyro DMG +15%", value: { dmgBonusPyro: 15 }, scope: "self" },
    set4pc: { desc: "Overloaded/Burning/Burgeon +40%; Vaporize/Melt +15%; Skill boosts 2pc to +22.5% (max 3 stacks = +50% 2pc each)", value: { reactionBonus: 15 }, scope: "self" } },
  { id: "deepwood-memories", name: "Deepwood Memories", rarity: 5, icon: "UI_RelicIcon_15025_1",
    set2pc: { desc: "Dendro DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "Skill/Burst hit: −30% Dendro RES for 8s (off-field ok)", value: { resShred: 30 }, scope: "team", durationInfo: { seconds: 8 } } },
  { id: "defenders-will", name: "Defender's Will", rarity: 4, icon: "UI_RelicIcon_10003_1",
    set2pc: { desc: "DEF +30%", value: undefined, scope: "self" },
    set4pc: { desc: "Elemental RES +30% per matching party element", value: undefined, scope: "self" } },
  { id: "desert-pavilion-chronicle", name: "Desert Pavilion Chronicle", rarity: 5, icon: "UI_RelicIcon_15041_1",
    set2pc: { desc: "Anemo DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "Charged Attack: +10% ATK SPD, +40% NA/CA/Plunge DMG for 15s", value: undefined, scope: "self" } },
  { id: "disenchantment-in-deep-shadow", name: "Disenchantment in Deep Shadow", rarity: 5, icon: "UI_RelicIcon_15050_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "Superconduct/Stellar-Conduct DMG +80%/+40%; +16% CRIT Rate vs affected", value: undefined, scope: "self" } },
  { id: "echoes-of-an-offering", name: "Echoes of an Offering", rarity: 5, icon: "UI_RelicIcon_15036_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "NA has 36% chance to deal +70% ATK as extra NA DMG", value: undefined, scope: "self" } },
  { id: "emblem-of-severed-fate", name: "Emblem of Severed Fate", rarity: 5, icon: "UI_RelicIcon_15020_1",
    set2pc: { desc: "Energy Recharge +20%", value: undefined, scope: "self" },
    set4pc: { desc: "Burst DMG +25% of ER (max +75%)", value: undefined, scope: "self" } },
  { id: "finale-of-the-deep-galleries", name: "Finale of the Deep Galleries", rarity: 5, icon: "UI_RelicIcon_15045_1",
    set2pc: { desc: "Cryo DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "At 0 Energy: +60% NA DMG & +60% Burst DMG (alternating)", value: undefined, scope: "self" } },
  { id: "flower-of-paradise-lost", name: "Flower of Paradise Lost", rarity: 5, icon: "UI_RelicIcon_15040_1",
    set2pc: { desc: "EM +80", value: undefined, scope: "self" },
    set4pc: { desc: "Bloom/Hyperbloom/Burgeon +40% (+25% more per proc, max 4)", value: undefined, scope: "self" } },
  { id: "fragment-of-harmonic-whimsy", name: "Fragment of Harmonic Whimsy", rarity: 5, icon: "UI_RelicIcon_15046_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "Bond of Life change: +18% DMG for 6s (max 3 stacks)", value: undefined, scope: "self" } },
  { id: "gambler", name: "Gambler", rarity: 4, icon: "UI_RelicIcon_10008_1",
    set2pc: { desc: "Elemental Skill DMG +20%", value: undefined, scope: "self" },
    set4pc: { desc: "Kill: 100% chance to reset Skill CD (15s cooldown)", value: undefined, scope: "self" } },
  { id: "gilded-dreams", name: "Gilded Dreams", rarity: 5, icon: "UI_RelicIcon_15038_1",
    set2pc: { desc: "EM +80", value: undefined, scope: "self" },
    set4pc: { desc: "On reaction: +14% ATK per same-element ally, +50 EM per different (max 3 each)", value: undefined, scope: "self" } },
  { id: "gladiators-finale", name: "Gladiator's Finale", rarity: 5, icon: "UI_RelicIcon_15001_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "+35% Normal Attack DMG (Sword/Claymore/Polearm)", value: undefined, scope: "self" } },
  { id: "golden-troupe", name: "Golden Troupe", rarity: 5, icon: "UI_RelicIcon_15032_1",
    set2pc: { desc: "Elemental Skill DMG +20%", value: undefined, scope: "self" },
    set4pc: { desc: "Skill DMG +25% (+25% more while off-field)", value: undefined, scope: "self" } },
  { id: "heart-of-depth", name: "Heart of Depth", rarity: 5, icon: "UI_RelicIcon_15016_1",
    set2pc: { desc: "Hydro DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "After Skill: +30% NA/CA DMG for 15s", value: undefined, scope: "self" } },
  { id: "husk-of-opulent-dreams", name: "Husk of Opulent Dreams", rarity: 5, icon: "UI_RelicIcon_15029_1",
    set2pc: { desc: "DEF +30%", value: undefined, scope: "self" },
    set4pc: { desc: "Curiosity stacks: +6% DEF & +6% Geo DMG each (max 4)", value: undefined, scope: "self" } },
  { id: "instructor", name: "Instructor", rarity: 4, icon: "UI_RelicIcon_10007_1",
    set2pc: { desc: "EM +80", value: undefined, scope: "self" },
    set4pc: { desc: "On reaction: all party members gain +120 EM for 8s", value: { em: 120 }, scope: "team", durationInfo: { seconds: 8 }, trigger: "Elemental Reaction" } },
  { id: "lavawalker", name: "Lavawalker", rarity: 5, icon: "UI_RelicIcon_14005_1",
    set2pc: { desc: "Pyro RES +40%", value: undefined, scope: "self" },
    set4pc: { desc: "+35% DMG vs Pyro-affected enemies", value: undefined, scope: "self" } },
  { id: "long-nights-oath", name: "Long Night's Oath", rarity: 5, icon: "UI_RelicIcon_15054_1",
    set2pc: { desc: "Plunging Attack DMG +25%", value: undefined, scope: "self" },
    set4pc: { desc: "Plunge/CA/Skill hit: +15% Plunge DMG per stack (max 5)", value: undefined, scope: "self" } },
  { id: "lucky-dog", name: "Lucky Dog", rarity: 3, icon: "UI_RelicIcon_10011_1",
    set2pc: { desc: "DEF +100", value: undefined, scope: "self" },
    set4pc: { desc: "Picking up Mora heals 300 HP", value: undefined, scope: "self" } },
  { id: "maiden-beloved", name: "Maiden Beloved", rarity: 5, icon: "UI_RelicIcon_14004_1",
    set2pc: { desc: "Healing Effectiveness +15%", value: undefined, scope: "self" },
    set4pc: { desc: "Skill/Burst: +20% healing received by party for 10s", value: undefined, scope: "self" } },
  { id: "marechaussee-hunter", name: "Marechaussee Hunter", rarity: 5, icon: "UI_RelicIcon_15039_1",
    set2pc: { desc: "NA/CA DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "HP change: +12% CRIT Rate per stack (max 3 = +36%)", value: undefined, scope: "self" } },
  { id: "martial-artist", name: "Martial Artist", rarity: 4, icon: "UI_RelicIcon_10006_1",
    set2pc: { desc: "NA/CA DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "After Skill: +25% NA/CA DMG for 8s", value: undefined, scope: "self" } },
  { id: "night-of-the-skys-unveiling", name: "Night of the Sky's Unveiling", rarity: 5, icon: "UI_RelicIcon_15056_1",
    set2pc: { desc: "EM +80", value: undefined, scope: "self" },
    set4pc: { desc: "On Lunar Reaction: +15%/+30% CRIT Rate (Gleaming Moon); party Lunar DMG +10%/effect", value: { critRate: 30 }, scope: "team" } },
  { id: "nighttime-whispers-in-the-echoing-woods", name: "Nighttime Whispers in the Echoing Woods", rarity: 5, icon: "UI_RelicIcon_15042_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "After Skill: +20% Geo DMG (×2.5 under Crystallize shield)", value: undefined, scope: "self" } },
  { id: "noblesse-oblige", name: "Noblesse Oblige", rarity: 5, icon: "UI_RelicIcon_15007_1",
    set2pc: { desc: "Burst DMG +20%", value: undefined, scope: "self" },
    set4pc: { desc: "On Burst: all party members gain +20% ATK for 12s", value: { atkPct: 20 }, scope: "team", durationInfo: { seconds: 12 }, trigger: "Elemental Burst" } },
  { id: "nymphs-dream", name: "Nymph's Dream", rarity: 5, icon: "UI_RelicIcon_15035_1",
    set2pc: { desc: "Hydro DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "Attack hits: +7/16/25% ATK & +4/9/15% Hydro DMG (stacks)", value: undefined, scope: "self" } },
  { id: "obsidian-codex", name: "Obsidian Codex", rarity: 5, icon: "UI_RelicIcon_15048_1",
    set2pc: { desc: "Nightsoul state on-field: +15% DMG", value: undefined, scope: "self" },
    set4pc: { desc: "Consuming 1 Nightsoul point: +40% CRIT Rate for 6s", value: undefined, scope: "self" } },
  { id: "ocean-hued-clam", name: "Ocean-Hued Clam", rarity: 5, icon: "UI_RelicIcon_15024_1",
    set2pc: { desc: "Healing Bonus +15%", value: undefined, scope: "self" },
    set4pc: { desc: "Sea-Dyed Foam: deals 90% of accumulated healing as Physical DMG (max 27k)", value: undefined, scope: "self" } },
  { id: "pale-flame", name: "Pale Flame", rarity: 5, icon: "UI_RelicIcon_15018_1",
    set2pc: { desc: "Physical DMG +25%", value: undefined, scope: "self" },
    set4pc: { desc: "Skill hit: +9% ATK (max 2 stacks); at 2 stacks, 2pc effect +100% (total +50% Phys DMG)", value: undefined, scope: "self" } },
  { id: "prayers-for-destiny", name: "Prayers for Destiny", rarity: 3, icon: "UI_RelicIcon_10009_3",
    set2pc: { desc: "Cryo/Electro/Aquatic Curse CD −40%", value: undefined, scope: "self" },
    set4pc: { desc: "—", value: undefined, scope: "self" } },
  { id: "prayers-for-illumination", name: "Prayers for Illumination", rarity: 3, icon: "UI_RelicIcon_10009_2",
    set2pc: { desc: "Flammation CD −40%", value: undefined, scope: "self" },
    set4pc: { desc: "—", value: undefined, scope: "self" } },
  { id: "prayers-for-wisdom", name: "Prayers for Wisdom", rarity: 3, icon: "UI_RelicIcon_10009_4",
    set2pc: { desc: "Electrocution CD −40%", value: undefined, scope: "self" },
    set4pc: { desc: "—", value: undefined, scope: "self" } },
  { id: "prayers-to-springtime", name: "Prayers to Springtime", rarity: 3, icon: "UI_RelicIcon_10009_1",
    set2pc: { desc: "Frozen CD −40%", value: undefined, scope: "self" },
    set4pc: { desc: "—", value: undefined, scope: "self" } },
  { id: "resolution-of-sojourner", name: "Resolution of Sojourner", rarity: 4, icon: "UI_RelicIcon_10001_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "Charged Attack CRIT Rate +30%", value: undefined, scope: "self" } },
  { id: "retracing-bolide", name: "Retracing Bolide", rarity: 5, icon: "UI_RelicIcon_15015_1",
    set2pc: { desc: "Shield Strength +35%", value: undefined, scope: "self" },
    set4pc: { desc: "Shielded: +40% NA/CA DMG", value: undefined, scope: "self" } },
  { id: "scholar", name: "Scholar", rarity: 4, icon: "UI_RelicIcon_10012_1",
    set2pc: { desc: "Energy Recharge +20%", value: undefined, scope: "self" },
    set4pc: { desc: "Particle/Orb: +3 Energy to bow/catalyst party members", value: undefined, scope: "self" } },
  { id: "scroll-of-the-hero-of-cinder-city", name: "Scroll of the Hero of Cinder City", rarity: 5, icon: "UI_RelicIcon_15043_1",
    set2pc: { desc: "Nightsoul Burst: +6 Energy", value: undefined, scope: "self" },
    set4pc: {
      desc: "Elemental Reaction: party +12% elemental DMG for 15s; +28% in Nightsoul's Blessing (total +40%) for 20s",
      value: { dmgBonus: 12 },
      scope: "team",
      trigger: "Elemental Reaction related to holder's Element",
      durationInfo: { seconds: 20 },
      conditionInfo: {
        type: "state",
        value: "Nightsoul's Blessing",
        label: "Nightsoul's Blessing",
        multiplier: 3.3333333333333335,
      },
    } },
  { id: "shimenawas-reminiscence", name: "Shimenawa's Reminiscence", rarity: 5, icon: "UI_RelicIcon_15022_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "Skill with 15+ Energy: −15 Energy, +50% NA/CA/Plunge DMG for 10s", value: undefined, scope: "self" } },
  { id: "silken-moons-serenade", name: "Silken Moon's Serenade", rarity: 5, icon: "UI_RelicIcon_15057_1",
    set2pc: { desc: "Energy Recharge +20%", value: undefined, scope: "self" },
    set4pc: { desc: "Elemental DMG: party +60/+120 EM (Gleaming Moon) for 8s (off-field ok)", value: { em: 120 }, scope: "team" } },
  { id: "song-of-days-past", name: "Song of Days Past", rarity: 5, icon: "UI_RelicIcon_15033_1",
    set2pc: { desc: "Healing Bonus +15%", value: undefined, scope: "self" },
    set4pc: { desc: "Healing → Waves of Days Past: active char DMG +8% of healing (max 15k, 5 hits)", value: { atkFlat: 1200 }, scope: "team" } },
  { id: "tenacity-of-the-millelith", name: "Tenacity of the Millelith", rarity: 5, icon: "UI_RelicIcon_15017_1",
    set2pc: { desc: "HP +20%", value: undefined, scope: "self" },
    set4pc: { desc: "Skill hit: nearby party +20% ATK & +30% shield strength for 3s", value: { atkPct: 20 }, scope: "team", durationInfo: { seconds: 3 }, trigger: "Elemental Skill Hit" } },
  { id: "the-exile", name: "The Exile", rarity: 4, icon: "UI_RelicIcon_10002_1",
    set2pc: { desc: "Energy Recharge +20%", value: undefined, scope: "self" },
    set4pc: { desc: "On Burst: +2 Energy to party (not wearer) every 2s for 6s", value: undefined, scope: "self" } },
  { id: "thundering-fury", name: "Thundering Fury", rarity: 5, icon: "UI_RelicIcon_15005_1",
    set2pc: { desc: "Electro DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "Overloaded/Electro-Charged/Superconduct/Hyperbloom +40%; Aggravate +20%; Skill CD −1s", value: undefined, scope: "self" } },
  { id: "thundersoother", name: "Thundersoother", rarity: 5, icon: "UI_RelicIcon_14002_1",
    set2pc: { desc: "Electro RES +40%", value: undefined, scope: "self" },
    set4pc: { desc: "+35% DMG vs Electro-affected enemies", value: undefined, scope: "self" } },
  { id: "tiny-miracle", name: "Tiny Miracle", rarity: 4, icon: "UI_RelicIcon_10013_1",
    set2pc: { desc: "All Elemental RES +20%", value: undefined, scope: "self" },
    set4pc: { desc: "Incoming elemental DMG: +30% RES for 10s", value: undefined, scope: "self" } },
  { id: "traveling-doctor", name: "Traveling Doctor", rarity: 3, icon: "UI_RelicIcon_10014_1",
    set2pc: { desc: "Incoming healing +20%", value: undefined, scope: "self" },
    set4pc: { desc: "On Burst: heal 20% HP", value: undefined, scope: "self" } },
  { id: "unfinished-reverie", name: "Unfinished Reverie", rarity: 5, icon: "UI_RelicIcon_15047_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "Out of combat 3s: +50% DMG; burning presence sustains it", value: undefined, scope: "self" } },
  { id: "vermilion-hereafter", name: "Vermillion Hereafter", rarity: 5, icon: "UI_RelicIcon_15031_1",
    set2pc: { desc: "ATK +18%", value: undefined, scope: "self" },
    set4pc: { desc: "After Burst: Nascent Light +8% ATK (+10% more per HP drop, max 4)", value: undefined, scope: "self" } },
  { id: "viridescent-venerer", name: "Viridescent Venerer", rarity: 5, icon: "UI_RelicIcon_15002_1",
    set2pc: { desc: "Anemo DMG +15%", value: undefined, scope: "self" },
    set4pc: { desc: "Swirl: −40% RES to swirled element for 10s", value: { resShred: 40 }, scope: "team", durationInfo: { seconds: 10 }, trigger: "Swirl Reaction" } },
  { id: "vourukashas-glow", name: "Vourukasha's Glow", rarity: 5, icon: "UI_RelicIcon_15037_1",
    set2pc: { desc: "HP +20%", value: undefined, scope: "self" },
    set4pc: { desc: "Skill/Burst DMG +10% (+80% more after taking DMG, 5 stacks)", value: undefined, scope: "self" } },
  { id: "wanderers-troupe", name: "Wanderer's Troupe", rarity: 5, icon: "UI_RelicIcon_15003_1",
    set2pc: { desc: "EM +80", value: undefined, scope: "self" },
    set4pc: { desc: "+35% Charged Attack DMG (Catalyst/Bow)", value: undefined, scope: "self" } },
];

/** Lookup + default fallback so new sets still resolve. */
export function findArtifactSet(setId: string): ArtifactSetDef | undefined {
  if (!setId) return undefined;
  const norm = setId.toLowerCase().replace(/[^a-z0-9]/g, "");
  return ARTIFACT_SETS.find(
    (s) =>
      s.id === setId ||
      s.id.toLowerCase().replace(/[^a-z0-9]/g, "") === norm ||
      slugOf(s.name) === slugOf(setId)
  );
}

/* ---------------- Weapon passives (team buffs only) ---------------- */

export const WEAPON_PASSIVES: TeamBuffDef[] = [
  {
    id: "ttds",
    name: "Thrilling Tales of Dragon Slayers",
    source: "weapon",
    weaponId: "thrilling-tales-of-dragon-slayers",
    passiveName: "Heritage",
    passiveText:
      "When switching characters, the new character taking the field has their ATK increased by 24% (R1) / 48% (R5) for 10s. This effect can only occur once every 20s.",
    desc: "Switching in grants the new active character +24% ATK at R1 · +48% at R5 for 10s",
    value: { atkPct: 24 },
    refine: { r1: { atkPct: 24 }, r5: { atkPct: 48 } },
    durationInfo: { seconds: 10 },
    cooldown: { seconds: 20 },
    trigger: "Switching characters",
  },
  {
    id: "elegy",
    name: "Elegy for the End",
    source: "weapon",
    weaponId: "elegy-for-the-end",
    passiveName: "Parting Reminiscence",
    passiveText:
      "A part of the 'Millennial Movement' that wanders amidst the winds. Increases Elemental Mastery by 60. When the Elemental Skills or Elemental Bursts of the character wielding this weapon hit opponents, the character gains a Sigil of Remembrance (once every 0.2s, works off-field). At 4 sigils, consume them all and give nearby party members the 'Millennial Movement: Farewell Song' effect for 12s: +100 Elemental Mastery and +20% ATK. No sigils can be gained for 20s afterwards. Buffs of the same type from the 'Millennial Movement' do not stack.",
    desc: "+100 EM and +20% ATK at R1 · +200 EM & +40% at R5 (party)",
    value: { em: 100, atkPct: 20 },
    refine: { r1: { em: 100, atkPct: 20 }, r5: { em: 200, atkPct: 40 } },
    durationInfo: { seconds: 12 },
    trigger: "4 Sigils of Remembrance",
  },
  {
    id: "freedom-sworn",
    name: "Freedom-Sworn",
    source: "weapon",
    weaponId: "freedom-sworn",
    passiveName: "Revolutionary Chorale",
    passiveText:
      "A part of the 'Millennial Movement' that wanders amidst the winds. Increases DMG by 10%. When the character equipped with this weapon triggers an Elemental Reaction, they gain a Sigil of Rebellion (once every 0.5s, works off-field). At 2 sigils, consume them and give nearby party members the 'Millennial Movement: Song of Resistance' effect for 12s: Normal, Charged and Plunging Attack DMG +16% and ATK +20%. No sigils can be gained for 20s afterwards. Buffs of the same type from the 'Millennial Movement' do not stack.",
    desc: "+16% DMG and +20% ATK at R1 · +32% DMG & +40% ATK at R5 (party)",
    value: { dmgBonus: 16, atkPct: 20 },
    refine: {
      r1: { dmgBonus: 16, atkPct: 20 },
      r5: { dmgBonus: 32, atkPct: 40 },
    },
    durationInfo: { seconds: 12 },
    trigger: "2 Sigils of Rebellion",
  },
  {
    id: "key-khaj-nisut",
    name: "Key of Khaj-Nisut",
    source: "weapon",
    weaponId: "key-khaj-nisut",
    passiveName: "Song of the Khvarena of Good and Evil",
    passiveText:
      "HP increased by 20%. When an Elemental Skill hits opponents, gain the Grand Hymn effect for 20s, which increases nearby party members' Elemental Mastery based on 0.12% of the equipping character's Max HP (once every 0.3s, up to 3 stacks). At 3 stacks — or when the third stack's duration refreshes — nearby party members' EM is increased based on 0.2% of the equipping character's Max HP for 20s.",
    desc: "Grand Hymn: +0.2% (R1) / +0.4% (R5) of wielder's Max HP as EM to party",
    scope: "team",
    value: (m) => {
      const scaling = calculateWeaponStatScaling("key-khaj-nisut", m.refinement ?? 1, m.stats, m.effectState);
      return scaling?.teamBuffs ?? { em: 100 };
    },
    refine: { r1: { em: 100 }, r5: { em: 200 } },
    durationInfo: { seconds: 20 },
    trigger: "3 stacks of Grand Hymn",
  },
  {
    id: "xiphos",
    name: "Xiphos' Moonlight",
    source: "weapon",
    weaponId: "xiphos-moonlight",
    passiveName: "Jinni's Whisper",
    passiveText:
      "Every 10s, the following effect triggers: the equipping character gains Energy Recharge equal to 0.036% of their Elemental Mastery for 10s, and nearby party members gain 30% of this Energy Recharge for the same duration.",
    desc: "Shares ER → +30% ATK at 1000 EM (R1) · +60% (R5)",
    value: { atkPct: 30 },
    refine: { r1: { atkPct: 30 }, r5: { atkPct: 60 } },
  },
  {
    id: "peak-patrol-song",
    name: "Peak Patrol Song",
    source: "weapon",
    weaponId: "peak-patrol-song",
    scope: "team",
    passiveName: "Ode to Flowers",
    passiveText:
      "ATK is increased by 16%. When nearby party members trigger a Crystallize reaction, the equipping character gains a Crest of Fated Frost for 15s (once every 0.3s, max 2 stacks). With 2 stacks: DEF +8% and all Elemental DMG +10%. When a Crest of Fated Frost's duration expires, 5 stacks are converted into the Lost Labyrinth effect for 9s, which grants nearby party members +0.8% Elemental DMG per 1,000 DEF of the equipping character (max 16% R1 / 32% R5).",
    desc: "Ode to Flowers: party +16% Elemental DMG at R1 · +32% at R5",
    value: { dmgBonus: 16 },
    refine: { r1: { dmgBonus: 16 }, r5: { dmgBonus: 32 } },
    durationInfo: { seconds: 9 },
  },
  {
    id: "starcallers-watch",
    name: "Starcaller's Watch",
    source: "weapon",
    weaponId: "starcallers-watch",
    scope: "team",
    passiveName: "Starcaller's Grace",
    passiveText:
      "When the equipping character creates a shield or triggers Frozen or Melt, they gain the 'Starcaller's Grace' effect for 15s: All nearby party members gain 28% Elemental DMG Bonus for Cryo and Pyro (R1) / 56% (R5). Effects of the same type cannot stack.",
    desc: "Shield / Frozen / Melt: party gains +28% Cryo & Pyro DMG for 15s at R1 · +56% at R5",
    value: { dmgBonusCryo: 28, dmgBonusPyro: 28 },
    refine: {
      r1: { dmgBonusCryo: 28, dmgBonusPyro: 28 },
      r5: { dmgBonusCryo: 56, dmgBonusPyro: 56 },
    },
    trigger: "Shield, Frozen, or Melt",
    durationInfo: { seconds: 15 },
    parseStatus: "manually_verified",
  },
  {
    id: "uraku-misugiri",
    name: "Uraku Misugiri",
    source: "weapon",
    weaponId: "uraku-misugiri",
    scope: "self",
    passiveName: "The Forger's Secret",
    passiveText:
      "Normal Attack DMG +16% and Elemental Skill DMG +24%. When a nearby active character deals Geo DMG, the equipping character gains the Oath of Trueblade effect: DEF +20% for 15s (once every 0.3s, max 2 stacks).",
    desc: "+16% NA & +24% Skill DMG, +20% DEF (R1) · +32%/+48% & +40% DEF (R5) after a Geo hit",
    value: { dmgBonus: 16, defPct: 20 },
    refine: { r1: { dmgBonus: 16, defPct: 20 }, r5: { dmgBonus: 32, defPct: 40 } },
  },
  {
    id: "redhorn-stonethresher",
    name: "Redhorn Stonethresher",
    source: "weapon",
    weaponId: "redhorn-stonethresher",
    scope: "self",
    passiveName: "Gokadaiou Otogibanashi",
    passiveText:
      "DEF is increased by 28%. Normal and Charged Attack DMG is increased by 40% of the equipping character's DEF.",
    desc: "+28% DEF & +40% of DEF as Normal/Charged DMG (R1) · +56% DEF & +80% (R5)",
    value: { defPct: 28, dmgBonus: 40 },
    refine: { r1: { defPct: 28, dmgBonus: 40 }, r5: { defPct: 56, dmgBonus: 80 } },
  },
  {
    id: "mistsplitter-reforged",
    name: "Mistsplitter Reforged",
    source: "weapon",
    weaponId: "mistsplitter-reforged",
    scope: "self",
    passiveName: "Mistsplitter's Edge",
    passiveText:
      "Gain 12% All Elemental DMG Bonus. Gain the might of the Mistsplitter's Emblem at stacks 1/2/3, which grants an additional 8/16/28% Elemental DMG Bonus based on: Normal Attack deals Elemental DMG (1 stack); the character's Elemental Burst hits (2 stacks); the character's Energy is below 30% (3 stacks).",
    desc: "+12% Elemental DMG (R1) · +24% (R5), up to 3 stacks with +8% more per stack",
    value: { dmgBonus: 12 },
    refine: { r1: { dmgBonus: 12 }, r5: { dmgBonus: 24 } },
  },
  {
    id: "staff-of-homa",
    name: "Staff of Homa",
    source: "weapon",
    weaponId: "staff-of-homa",
    scope: "self",
    passiveName: "Reckless Cinnabar",
    passiveText:
      "HP is increased by 20%. Additionally, provides an ATK Bonus based on 0.8% of the wielder's Max HP. When the wielder's HP is less than 50%, this ATK Bonus is increased by an additional 1% of Max HP.",
    desc: "+20% Max HP & +0.8% of Max HP as ATK (R1) · +40% & +1.6% (R5)",
    value: { hpPct: 20, atkPct: 0 },
    refine: { r1: { hpPct: 20, atkPct: 0 }, r5: { hpPct: 40, atkPct: 0 } },
  },
  {
    id: "primordial-jade-cutter",
    name: "Primordial Jade Cutter",
    source: "weapon",
    weaponId: "primordial-jade-cutter",
    scope: "self",
    passiveName: "Protector's Virtue",
    passiveText:
      "HP is increased by 20%. Additionally, provides an ATK Bonus based on 1.2% of the wielder's Max HP.",
    desc: "+20% Max HP & +1.2% of Max HP as ATK (R1) · +40% & +2.4% (R5)",
    value: { hpPct: 20, atkPct: 0 },
    refine: { r1: { hpPct: 20, atkPct: 0 }, r5: { hpPct: 40, atkPct: 0 } },
  },
  {
    id: "thundering-pulse",
    name: "Thundering Pulse",
    source: "weapon",
    weaponId: "thundering-pulse",
    scope: "self",
    passiveName: "Rule, Thundering Pulse",
    passiveText:
      "Increases ATK by 20% and grants the might of the Thunder Emblem. At stacks 1/2/3, Normal Attack DMG is increased by 12/24/40%: Normal Attack deals Elemental DMG (1 stack); casting an Elemental Skill (2 stacks); Energy below 100% (3 stacks). Stacks are consumed when the character leaves the field.",
    desc: "+20% ATK (R1) · +40% (R5) + up to +24% NA DMG from stacks",
    value: { atkPct: 20 },
    refine: { r1: { atkPct: 20 }, r5: { atkPct: 40 } },
  },
  {
    id: "wolfs-gravestone",
    name: "Wolf's Gravestone",
    source: "weapon",
    weaponId: "wolf-s-gravestone",
    passiveName: "Wolfish Tracker",
    passiveText:
      "Increases ATK by 20%. On hit, attacks against opponents with less than 30% HP increase all party members' ATK by 40% for 12s. This effect can only occur once every 30s.",
    desc: "Below 30% HP enemy: party ATK +40% at R1 · +80% at R5 (also grants the wielder +20% ATK passively)",
    value: { atkPct: 40 },
    refine: { r1: { atkPct: 40 }, r5: { atkPct: 80 } },
  },
  {
    id: "hakushin-ring",
    name: "Hakushin Ring",
    source: "weapon",
    weaponId: "hakushin-ring",
    passiveName: "Sakura Saiguu's Forging",
    passiveText:
      "After the character equipped with this weapon triggers an Electro elemental reaction, nearby party members of an Elemental Type involved in the elemental reaction receive a 10% Elemental DMG Bonus for their element for 6s. Effects of the same type cannot stack.",
    desc: "On an Electro reaction: party gains +10% elemental DMG for the reacted element at R1 · +20% at R5",
    value: { dmgBonus: 10 },
    refine: { r1: { dmgBonus: 10 }, r5: { dmgBonus: 20 } },
  },
  {
    id: "a-thousand-blazing-suns",
    name: "A Thousand Blazing Suns",
    source: "weapon",
    weaponId: "a-thousand-blazing-suns",
    scope: "self",
    passiveName: "Sunset Reignites the Dawn",
    passiveText:
      "Gain the \"Scorching Brilliance\" effect when using an Elemental Skill or Burst: CRIT DMG increased by 20% and ATK increased by 28% for 6s (R1) · +40%/+56% (R5). This effect can trigger once every 10s. While a \"Scorching Brilliance\" instance is active, its duration is increased by 2s after Normal or Charged attacks deal Elemental DMG. This effect can trigger once every second, and the max duration increase is 6s. Additionally, when the equipping character is in the Nightsoul's Blessing state, \"Scorching Brilliance\" effects are increased by 75% (+75% effect = +35%..+70% CRIT DMG, +49%..+98% ATK), and its duration will not count down when the equipping character is off-field.",
    desc: "Scorching Brilliance: +20% CRIT DMG & +28% ATK for 6s (R1) · +40%/+56% (R5); +75% value while in Nightsoul's Blessing",
    value: { critDmg: 20, atkPct: 28 },
    refine: { r1: { critDmg: 20, atkPct: 28 }, r5: { critDmg: 40, atkPct: 56 } },
    trigger: "Elemental Skill or Burst",
    cooldown: { seconds: 10 },
    durationInfo: {
      seconds: 6,
      extension: {
        perTrigger: 2,
        maxExtension: 6,
        trigger: "Normal or Charged Attack dealing Elemental DMG",
      },
      pauseWhileOffField: true,
    },
    conditionInfo: {
      type: "state",
      value: "Nightsoul's Blessing",
      label: "Nightsoul's Blessing",
      multiplier: 1.75,
    },
    parseStatus: "manually_verified",
  },
];

/** Look up a weapon's full passive (name + full description) for the UI —
 *  undefined when the weapon's passive is not in the curated database yet. */
export function weaponPassiveFor(
  weaponId: string
): { id: string; name: string; passiveName?: string; passiveText?: string; desc: string } | undefined {
  if (!weaponId) return undefined;
  const def = WEAPON_PASSIVES.find(
    (d) => d.weaponId === weaponId || weaponPassiveMatches(d, { weaponId } as TeamMember)
  );
  if (!def) return undefined;
  return {
    id: def.id,
    name: def.name,
    passiveName: def.passiveName,
    passiveText: def.passiveText,
    desc: def.desc,
  };
}

/** The passive's numeric value at a specific refinement (R1..R5), resolved by
 *  the same interpolation the engine uses — so the UI can never drift from
 *  what actually lands in the calculation. */
export function weaponPassiveValueAt(
  weaponId: string,
  refinement: number
): TeamBuffValue | undefined {
  if (!weaponId) return undefined;
  const def = WEAPON_PASSIVES.find(
    (d) => d.weaponId === weaponId || weaponPassiveMatches(d, { weaponId } as TeamMember)
  );
  if (!def) return undefined;
  return refinedWeaponValue(def, { refinement } as TeamMember);
}

/* ---------------- Buff catalog (free-form, any character) ---------------- */

export type CatalogBuff = {
  id: string;
  name: string;
  group: string;
  desc: string;
  value: TeamBuffValue;
};

export const BUFF_CATALOG: CatalogBuff[] = [
  // ATK
  { id: "c-atk-flat", name: "Flat ATK", group: "ATK", desc: "e.g. Bennett Q, TTDS passive", value: { atkFlat: 1000 } },
  { id: "c-atk-pct", name: "ATK%", group: "ATK", desc: "e.g. Noblesse, Pyro resonance", value: { atkPct: 20 } },
  { id: "c-atk-share", name: "Base ATK share", group: "ATK", desc: "Bennett-style scaling", value: { atkFlat: 600 } },
  // DMG
  { id: "c-dmg", name: "All DMG%", group: "DMG", desc: "e.g. Mona Omen, Furina burst", value: { dmgBonus: 40 } },
  { id: "c-dmg-elem", name: "Elemental DMG%", group: "DMG", desc: "e.g. Kazuha A4, Scroll 4pc", value: { dmgBonus: 40 } },
  { id: "c-dmg-phys", name: "Physical DMG%", group: "DMG", desc: "Physical carry buffs", value: { dmgBonusPhys: 30 } },
  // RES
  { id: "c-shred", name: "RES Shred", group: "RES", desc: "e.g. VV −40%, Zhongli −20%", value: { resShred: 40 } },
  { id: "c-shred-phys", name: "Physical RES Shred", group: "RES", desc: "e.g. Superconduct −40%", value: { resShredPhys: 40 } },
  { id: "c-shred-both", name: "All RES Shred", group: "RES", desc: "e.g. Zhongli Jade Shield", value: { resShred: 20, resShredPhys: 20 } },
  // CRIT
  { id: "c-cr", name: "CRIT Rate", group: "CRIT", desc: "e.g. Rosaria A4, Blizzard 4pc", value: { critRate: 15 } },
  { id: "c-cd", name: "CRIT DMG", group: "CRIT", desc: "e.g. Escoffier C1, Sara C6", value: { critDmg: 60 } },
  { id: "c-cr-cd", name: "CRIT Rate + DMG", group: "CRIT", desc: "e.g. No Tomorrow food", value: { critRate: 15, critDmg: 30 } },
  // EM
  { id: "c-em", name: "Elemental Mastery", group: "EM", desc: "e.g. Sucrose A4, Instructor 4pc", value: { em: 120 } },
  // DEF
  { id: "c-def-shred", name: "DEF Shred", group: "DEF", desc: "e.g. Lisa A4, Ayaka C4", value: { defShred: 30 } },
];

/* ---------------- Element resonance (auto-detected) ---------------- */

export const RESONANCES: {
  id: string;
  element: string;
  name: string;
  desc: string;
  value: TeamBuffValue;
}[] = [
  { id: "resonance-pyro", element: "Pyro", name: "Pyro Resonance", desc: "+25% ATK (2+ Pyro)", value: { atkPct: 25 } },
  { id: "resonance-hydro", element: "Hydro", name: "Hydro Resonance", desc: "+25% Max HP (2+ Hydro)", value: { atkFlat: 0 } },
  { id: "resonance-cryo", element: "Cryo", name: "Cryo Resonance", desc: "+15% CRIT Rate vs affected (2+ Cryo)", value: { critRate: 15 } },
  { id: "resonance-electro", element: "Electro", name: "Electro Resonance", desc: "Energy particles (2+ Electro)", value: {} },
  { id: "resonance-geo", element: "Geo", name: "Geo Resonance", desc: "+15% DMG while shielded (2+ Geo)", value: { dmgBonus: 15 } },
  { id: "resonance-dendro", element: "Dendro", name: "Dendro Resonance", desc: "+50 EM (2+ Dendro)", value: { em: 50 } },
];

export function activeResonances(elements: string[]): typeof RESONANCES {
  const counts = elements.reduce<Record<string, number>>((acc, el) => {
    if (el) acc[el] = (acc[el] ?? 0) + 1;
    return acc;
  }, {});
  return RESONANCES.filter((r) => (counts[r.element] ?? 0) >= 2);
}

/* ---------------- Aggregation ---------------- */

export function addBuff(a: TeamBuffValue, b: TeamBuffValue): TeamBuffValue {
  return {
    atkFlat: (a.atkFlat ?? 0) + (b.atkFlat ?? 0),
    atkPct: (a.atkPct ?? 0) + (b.atkPct ?? 0),
    defPct: (a.defPct ?? 0) + (b.defPct ?? 0),
    defFlat: (a.defFlat ?? 0) + (b.defFlat ?? 0),
    hpPct: (a.hpPct ?? 0) + (b.hpPct ?? 0),
    hpFlat: (a.hpFlat ?? 0) + (b.hpFlat ?? 0),
    dmgBonus: (a.dmgBonus ?? 0) + (b.dmgBonus ?? 0),
    dmgBonusPhys: (a.dmgBonusPhys ?? 0) + (b.dmgBonusPhys ?? 0),
    dmgBonusPyro: (a.dmgBonusPyro ?? 0) + (b.dmgBonusPyro ?? 0),
    dmgBonusHydro: (a.dmgBonusHydro ?? 0) + (b.dmgBonusHydro ?? 0),
    dmgBonusCryo: (a.dmgBonusCryo ?? 0) + (b.dmgBonusCryo ?? 0),
    dmgBonusElectro: (a.dmgBonusElectro ?? 0) + (b.dmgBonusElectro ?? 0),
    dmgBonusAnemo: (a.dmgBonusAnemo ?? 0) + (b.dmgBonusAnemo ?? 0),
    dmgBonusGeo: (a.dmgBonusGeo ?? 0) + (b.dmgBonusGeo ?? 0),
    dmgBonusDendro: (a.dmgBonusDendro ?? 0) + (b.dmgBonusDendro ?? 0),
    resShred: (a.resShred ?? 0) + (b.resShred ?? 0),
    resShredPhys: (a.resShredPhys ?? 0) + (b.resShredPhys ?? 0),
    critRate: (a.critRate ?? 0) + (b.critRate ?? 0),
    critDmg: (a.critDmg ?? 0) + (b.critDmg ?? 0),
    em: (a.em ?? 0) + (b.em ?? 0),
    er: (a.er ?? 0) + (b.er ?? 0),
    defShred: (a.defShred ?? 0) + (b.defShred ?? 0),
    reactionBonus: (a.reactionBonus ?? 0) + (b.reactionBonus ?? 0),
  };
}

export const mergeBuffValues = addBuff;

export interface WeaponStatScalingResult {
  selfBuffs: TeamBuffValue;
  teamBuffs: TeamBuffValue;
  transferredBuffs: TeamBuffValue;
  description: string;
}

/**
 * Generic Data-Driven Weapon Stat Scaling Engine
 * Computes dynamic self, team, and transferred buffs derived from the wielder's
 * resolved stats (Max HP, DEF, ATK, EM, ER).
 */
export function calculateWeaponStatScaling(
  weaponId: string,
  refinement: number,
  wielderStats: Partial<TeamMemberStats> | Record<string, number>,
  effectState?: Record<string, EffectRuntimeState>
): WeaponStatScalingResult | null {
  if (!weaponId) return null;
  const r = Math.max(1, Math.min(5, Math.round(refinement || 1)));
  const slug = slugOf(weaponId);

  // 1. Key of Khaj-Nisut (Song of the Khvarena of Good and Evil)
  // HP +20%..+40% (self).
  // Grand Hymn: Skill hit -> wielder gains EM based on 0.12%..0.24% of Max HP (max 3 stacks, self).
  // At 3 stacks (or refresh): party / transferred gains EM based on 0.2%..0.4% of Max HP for 20s.
  if (slug.includes("key-of-khaj-nisut") || slug.includes("key-khaj-nisut")) {
    const hp = Math.max(0, wielderStats.hp || 40000);
    const selfHpPct = 20 + (r - 1) * 5; // 20% to 40%
    const teamRatio = 0.002 + (r - 1) * 0.0005; // 0.2% to 0.4%
    const selfRatioPerStack = 0.0012 + (r - 1) * 0.0003; // 0.12% to 0.24%

    const stateKey = Object.keys(effectState || {}).find((k) => k.includes("key-of-khaj-nisut") || k.includes("key-khaj-nisut"));
    const stacks = stateKey && effectState?.[stateKey]?.stacks !== undefined
      ? effectState[stateKey].stacks
      : 3;

    const selfEm = Math.round(hp * selfRatioPerStack * stacks);
    const teamEm = stacks >= 3 ? Math.round(hp * teamRatio) : 0;
    const transferredEm = Math.round(hp * teamRatio);

    return {
      selfBuffs: { hpPct: selfHpPct, em: selfEm },
      teamBuffs: { em: teamEm },
      transferredBuffs: { em: transferredEm },
      description: `HP +${selfHpPct}% [self] · Grand Hymn (${stacks} stacks): +${selfEm} EM [self] · +${teamEm} EM [team] (based on ${Math.round(hp).toLocaleString()} Max HP)`,
    };
  }

  // 2. Peak Patrol Song (Ode to Flowers)
  // DEF +8%..+16% [self]. Lost Labyrinth: +0.8%..+1.6% Elemental DMG per 1,000 DEF (max 16%..32% DMG [team]).
  if (slug.includes("peak-patrol-song")) {
    const def = Math.max(0, wielderStats.def || 2500);
    const maxBonus = 16 + (r - 1) * 4; // 16% to 32%
    const ratio = 0.8 + (r - 1) * 0.2; // 0.8% to 1.6% per 1000 DEF
    const dmgBonus = Math.min(maxBonus, Number(((def / 1000) * ratio).toFixed(1)));
    return {
      selfBuffs: { defPct: 8 + (r - 1) * 2 },
      teamBuffs: { dmgBonus },
      transferredBuffs: { dmgBonus },
      description: `DEF +${8 + (r - 1) * 2}% [self] · Lost Labyrinth: +${dmgBonus}% All Elemental DMG [team] (based on ${Math.round(def).toLocaleString()} DEF)`,
    };
  }

  // 3. Staff of Homa (Reckless Cinnabar)
  // HP +20%..+40% [self]. ATK +0.8%..+1.6% of Max HP [self] (+1%..+2% more when <50% HP).
  if (slug.includes("staff-of-homa")) {
    const hp = Math.max(0, wielderStats.hp || 30000);
    const selfHpPct = 20 + (r - 1) * 5;
    const baseRatio = 0.008 + (r - 1) * 0.002;
    const lowHpRatio = 0.01 + (r - 1) * 0.0025;
    const isLowHp = Boolean(effectState?.["staff-of-homa-low-hp"]?.flags?.["HP < 50%"]);
    const atkFlat = Math.round(hp * (baseRatio + (isLowHp ? lowHpRatio : 0)));
    return {
      selfBuffs: { hpPct: selfHpPct, atkFlat },
      teamBuffs: {},
      transferredBuffs: {},
      description: `HP +${selfHpPct}% [self] · ATK +${atkFlat} [self] (based on ${Math.round(hp).toLocaleString()} Max HP)`,
    };
  }

  // 4. Hunter's Path (At the End of the Beast-Paths)
  // All Elemental DMG +12%..+24% [self]. CA DMG +160%..+320% of EM [self].
  if (slug.includes("hunters-path")) {
    const em = Math.max(0, wielderStats.em || 200);
    const elemDmg = 12 + (r - 1) * 3;
    const caRatio = 1.6 + (r - 1) * 0.4;
    const caFlatBonus = Math.round(em * caRatio);
    return {
      selfBuffs: { dmgBonus: elemDmg, atkFlat: caFlatBonus },
      teamBuffs: {},
      transferredBuffs: {},
      description: `All Elemental DMG +${elemDmg}% [self] · Charged Attack Flat Bonus +${caFlatBonus} [self] (based on ${em} EM)`,
    };
  }

  return null;
}

/**
 * Weapon passive value at the member's refinement (R1..R5), interpolated
 * linearly between the def's R1 and R5 values.
 */
export function refinedWeaponValue(
  def: TeamBuffDef,
  m: TeamMember
): TeamBuffValue {
  if (typeof def.value === "function") {
    return def.value(m);
  }
  const base = { ...def.value };
  if (!def.refine) return base;
  const r = Math.max(1, Math.min(5, Math.round(m.refinement ?? 1)));
  if (r === 1) return base;
  const t = (r - 1) / 4;
  const keys = Object.keys(base) as (keyof TeamBuffValue)[];
  const out: TeamBuffValue = {};
  for (const k of keys) {
    const a = base[k] ?? 0;
    const b = (def.refine.r5[k] as number) ?? a;
    out[k] = Math.round((a + (b - a) * t) * 10) / 10;
  }
  return out;
}

/**
 * Convert parsed weapon effects (from the genshin-db pipeline) into
 * grouped, toggleable ActiveBuff rows for memberBuffs. Multiple numeric
 * modifiers from the same weapon passive (e.g. CDMG + ATK%) are combined
 * into a single unified ActiveBuff row so descriptions are never duplicated.
 */
/**
 * Convert a specific WeaponInstance's parsed weapon effects into
 * grouped, toggleable ActiveBuff rows for memberBuffs.
 */
export function weaponInstanceToBuffs(
  w: WeaponInstance,
  m: TeamMember
): ActiveBuff[] {
  if (!w.weaponEffects?.length || !w.enabled) return [];

  // Group effects by sourceName + targetType + condition type/label
  const groups = new Map<string, Effect[]>();
  for (const e of w.weaponEffects) {
    const groupKey = `${e.sourceName || "weapon"}::${e.targetType || "self"}::${e.conditionInfo?.type || "none"}::${e.conditionInfo?.label || "none"}::${e.trigger || "none"}`;
    const list = groups.get(groupKey) ?? [];
    list.push(e);
    groups.set(groupKey, list);
  }

  const out: ActiveBuff[] = [];
  for (const [, effects] of groups) {
    const primary = effects[0];
    const sourceSlug = slugOf(primary.sourceName);
    const canonicalId = `weaponfx-${sourceSlug}-${slugOf(primary.targetType || "self")}-${slugOf(primary.conditionInfo?.label || primary.trigger || "base")}`;
    const id = (w.isPrimary || w.id === "w-primary")
      ? canonicalId
      : `weaponfx-${w.id}-${sourceSlug}-${slugOf(primary.targetType || "self")}-${slugOf(primary.conditionInfo?.label || primary.trigger || "base")}`;
    const findState = (targetKey: string) => {
      const direct = w.effectState?.[targetKey] ?? m.effectState?.[targetKey];
      if (direct) return direct;
      const targetSlug = slugOf(targetKey);
      const entry = Object.entries(w.effectState ?? m.effectState ?? {}).find(([k]) => slugOf(k) === targetSlug || targetSlug.includes(slugOf(k)) || slugOf(k).includes(targetSlug));
      return entry?.[1];
    };
    const resolvedState = findState(id) ?? findState(canonicalId);
    const isOn = m.enabled[id] !== false && m.enabled[canonicalId] !== false && w.enabled && effects.some((e) => e.enabled);
    const state = runtimeFor(primary.stacks, resolvedState);
    const stateFlag = stateFlagLabel(primary.conditionInfo);
    const stateActive =
      stateFlag !== undefined &&
      !!(resolvedState?.flags?.[stateFlag] ?? (resolvedState?.flags as any)?.[slugOf(stateFlag)]);

    const isWidsith = sourceSlug.includes("widsith");
    const isBlazingSuns = sourceSlug.includes("thousand-blazing-suns");

    const selectedWidsithNote =
      w.effectState?.[id]?.widsithNote ??
      m.effectState?.[id]?.widsithNote ??
      w.effectState?.[canonicalId]?.widsithNote ??
      m.effectState?.[canonicalId]?.widsithNote ??
      "aria";

    const combinedValue: TeamBuffValue = {};
    let talentLvMod: { talent: "na" | "skill" | "burst"; value: number; scope: BuffScope } | undefined = undefined;

    for (const e of effects) {
      if (e.stat === "talent_na" || e.stat === "talent_skill" || e.stat === "talent_burst") {
        talentLvMod = {
          talent: e.stat === "talent_na" ? "na" : e.stat === "talent_skill" ? "skill" : "burst",
          value: e.value,
          scope: w.target === "party" || w.target === "main-dps" || e.targetType === "party" || e.targetType === "all_allies" ? "team" : "self",
        };
        continue;
      }

      const key = e.stat as keyof TeamBuffValue;
      if (!(key in BUFF_FIELDS_MAP)) continue;

      if (isWidsith) {
        if (selectedWidsithNote === "none") continue;
        if (selectedWidsithNote === "recitative" && key !== "atkPct") continue;
        if (selectedWidsithNote === "aria" && key !== "dmgBonus") continue;
        if (selectedWidsithNote === "interlude" && key !== "em") continue;
      }

      const isShred = key === "resShred" || key === "resShredPhys" || key === "defShred";
      const reducing = e.operation === "reduce_flat" || e.operation === "reduce_percent";
      let signed = reducing && !isShred ? -e.value : e.value;

      if (isBlazingSuns && (stateActive || (w.effectState?.[id] ?? m.effectState?.[id] ?? w.effectState?.[canonicalId] ?? m.effectState?.[canonicalId])?.flags?.["Nightsoul's Blessing"])) {
        signed = Number((signed * 1.75).toFixed(2));
      }

      if ((sourceSlug.includes("key-of-khaj-nisut") || sourceSlug.includes("key-khaj-nisut")) && key === "em") {
        const scaling = calculateWeaponStatScaling("key-khaj-nisut", w.refinement ?? 1, m.stats, w.effectState ?? m.effectState);
        if (w.target === "party" || w.target === "main-dps" || primary.targetType === "party" || primary.targetType === "all_allies" || primary.targetType === "main_dps") {
          signed = scaling?.teamBuffs.em ?? signed;
        } else {
          signed = scaling?.selfBuffs.em ?? signed;
        }
      }

      const valAtState = resolveRecordAtRuntime(
        { [key]: signed },
        { stacks: e.stacks, conditionInfo: e.conditionInfo },
        state
      );
      if (valAtState[key] !== undefined) {
        combinedValue[key] = (combinedValue[key] ?? 0) + valAtState[key];
      }
    }

    const scope: BuffScope =
      w.target === "party" || w.target === "main-dps" ||
      primary.targetType === "party" ||
      primary.targetType === "all_allies" ||
      primary.targetType === "main_dps" ||
      primary.targetType === "enemy" ||
      w.target === "enemy"
        ? "team"
        : "self";

    out.push({
      id,
      name: (w.isPrimary || w.id === "w-primary") ? primary.sourceName : `${w.weaponName || primary.sourceName} (R${w.refinement || 1})`,
      source: "weapon",
      desc: primary.description || primary.sourceName,
      value: combinedValue,
      scope,
      locked: !isOn,
      talentLv: talentLvMod,
      conditionTarget: primary.targetType === "enemy" || w.target === "enemy" ? "enemy" : undefined,
      effectTarget: primary.targetType === "enemy" || w.target === "enemy" ? "enemy" : undefined,
      stacks: primary.stacks,
      currentStacks: state.stacks,
      conditionInfo: primary.conditionInfo,
      stateActive,
      widsithNote: isWidsith ? selectedWidsithNote : undefined,
      cooldown: primary.cooldown,
      durationInfo: primary.durationInfo,
      trigger: primary.trigger,
      parseStatus: primary.parseStatus,
    });
  }

  return out;
}

/**
 * Convert a specific ArtifactInstance into toggleable ActiveBuff rows.
 */
export function artifactInstanceToBuff(
  art: ArtifactInstance,
  m: TeamMember
): ActiveBuff[] {
  if (!art.enabled) return [];
  const set = findArtifactSet(art.setId);
  const parsed = parsedArtifactEffects.get(art.setId);
  const name = art.setName || set?.name || art.setId;
  const out: ActiveBuff[] = [];

  const tier = art.bonus === "4pc" ? 4 : 2;
  const parsedList = parsed?.[art.bonus === "4pc" ? "pc4" : "pc2"] ?? [];

  if (parsedList.length > 0) {
    for (const e of parsedList) {
      const id = `artifactfx-${art.id}-${art.setId}-${tier}pc-${e.id.split("-").pop()}`;
      const isOn = m.enabled[id] !== false && art.enabled && e.enabled;
      const state = runtimeFor(e.stacks, m.effectState?.[id]);
      const stateFlag = stateFlagLabel(e.conditionInfo);
      const stateActive = stateFlag !== undefined && !!m.effectState?.[id]?.flags?.[stateFlag];

      const key = e.stat as keyof TeamBuffValue;
      if (key in BUFF_FIELDS_MAP) {
        const isShred = key === "resShred" || key === "resShredPhys" || key === "defShred";
        const reducing = e.operation === "reduce_flat" || e.operation === "reduce_percent";
        const signed = reducing && !isShred ? -e.value : e.value;
        const valAtState = resolveRecordAtRuntime(
          { [key]: signed },
          { stacks: e.stacks, conditionInfo: e.conditionInfo },
          state
        );
        const scope: BuffScope =
          art.target === "party" || art.target === "main-dps" ||
          e.targetType === "party" || e.targetType === "all_allies" || e.targetType === "main_dps" ||
          e.targetType === "enemy" || art.target === "enemy"
            ? "team"
            : "self";

        out.push({
          id,
          name: `${name} (${tier}pc) [${art.id}]`,
          source: "artifact",
          desc: e.description || name,
          value: valAtState as TeamBuffValue,
          scope,
          locked: !isOn,
          conditionTarget: e.targetType === "enemy" || art.target === "enemy" ? "enemy" : undefined,
          effectTarget: e.targetType === "enemy" || art.target === "enemy" ? "enemy" : undefined,
          stacks: e.stacks,
          currentStacks: state.stacks,
          conditionInfo: e.conditionInfo,
          stateActive,
          cooldown: e.cooldown,
          durationInfo: e.durationInfo,
          trigger: e.trigger,
          parseStatus: e.parseStatus,
        });
      }
    }
  } else {
    const def = art.bonus === "4pc" ? set?.set4pc : set?.set2pc;
    if (def && def.value) {
      const id = `artifactfx-${art.id}-${art.setId}-${tier}pc`;
      const isOn = m.enabled[id] !== false && art.enabled;
      const state = runtimeFor(def.stacks, m.effectState?.[id]);
      const stateFlag = stateFlagLabel(def.conditionInfo);
      const stateActive = stateFlag !== undefined && !!m.effectState?.[id]?.flags?.[stateFlag];
      const valAtState = resolveRecordAtRuntime(
        def.value,
        { stacks: def.stacks, conditionInfo: def.conditionInfo },
        state
      );
      out.push({
        id,
        name: `${name} (${tier}pc) [${art.id}]`,
        source: "artifact",
        desc: def.desc,
        value: valAtState as TeamBuffValue,
        scope: art.target === "party" || art.target === "main-dps" || def.scope === "party" ? "team" : (def.scope ?? "self"),
        locked: !isOn,
        stacks: def.stacks,
        currentStacks: state.stacks,
        conditionInfo: def.conditionInfo,
        stateActive,
        cooldown: def.cooldown,
        durationInfo: def.durationInfo,
        trigger: def.trigger,
      });
    }
  }

  return out;
}

export function weaponEffectsToBuffs(m: TeamMember): ActiveBuff[] {
  const allWeapons = getMemberWeapons(m);
  if (allWeapons.length > 0) {
    const out: ActiveBuff[] = [];
    for (const w of allWeapons) {
      if (!w.enabled) continue;
      out.push(...weaponInstanceToBuffs(w, m));
    }
    return out;
  }

  if (!m.weaponEffects?.length) return [];
  const primaryW: WeaponInstance = {
    id: "w-primary",
    weaponId: m.weaponId,
    weaponName: m.weaponName,
    weaponType: m.weaponType,
    weaponBaseAtk: m.weaponBaseAtk,
    weaponLevel: m.weaponLevel,
    weaponAscension: m.weaponAscension,
    refinement: m.refinement || 1,
    enabled: true,
    target: "self",
    weaponEffects: m.weaponEffects,
    effectState: m.effectState,
    isPrimary: true,
  };
  return weaponInstanceToBuffs(primaryW, m);
}

const BUFF_FIELDS_MAP = Object.fromEntries(
  BUFF_FIELDS.map((f) => [f.key, f])
) as Partial<Record<keyof AggregatedBuffs, { key: keyof AggregatedBuffs; label: string; unit: string }>>;

/* ---------------- Parsed artifact set effects ---------------- */
const parsedArtifactEffects = new Map<
  string,
  { pc2: Effect[]; pc4: Effect[]; amplifier?: ReturnType<typeof extractSetAmplifier> }
>();

export function registerArtifactEffects(
  entries: { id: string; name: string; effect2Pc: string; effect4Pc: string }[]
): void {
  parsedArtifactEffects.clear();
  for (const e of entries) {
    const amplifier = extractSetAmplifier(e.effect4Pc);
    parsedArtifactEffects.set(e.id, {
      pc2: parseArtifactEffect(e.id, e.name, 2, e.effect2Pc),
      pc4: parseArtifactEffect(e.id, e.name, 4, e.effect4Pc),
      amplifier: amplifier ?? undefined,
    });
  }
}

export function parsedArtifactEffectsFor(
  setId: string
): { pc2: Effect[]; pc4: Effect[]; amplifier?: ReturnType<typeof extractSetAmplifier> } | undefined {
  return parsedArtifactEffects.get(setId);
}

/** Convert a parsed artifact Effect into a toggleable ActiveBuff row. */
function artifactEffectToBuff(
  effect: Effect,
  setId: string,
  setName: string,
  pieceCount: 2 | 4,
  count: number,
  enabledMap: Record<string, boolean | undefined>,
  fallbackScope: BuffScope,
  effectState?: Record<string, EffectRuntimeState>
): ActiveBuff | null {
  const id = `pieces-${setId}-${pieceCount}pc-${effect.id.split("-").pop()}`;
  const isOn = enabledMap[id] !== false && effect.enabled;
  const state = runtimeFor(effect.stacks, effectState?.[id]);
  const stateFlag = stateFlagLabel(effect.conditionInfo);
  const stateActive = stateFlag !== undefined && !!effectState?.[id]?.flags?.[stateFlag];

  if (effect.stat === "talent_na" || effect.stat === "talent_skill" || effect.stat === "talent_burst") {
    return {
      id,
      name: `${setName} (${pieceCount}pc · ${count} pcs) · ${effect.stat.replace("talent_", "").toUpperCase()}`,
      source: "artifact",
      desc: effect.description,
      value: {},
      scope: "self",
      locked: !isOn,
      talentLv: {
        talent: effect.stat === "talent_na" ? "na" : effect.stat === "talent_skill" ? "skill" : "burst",
        value: effect.value,
        scope: "team",
      },
      stacks: effect.stacks,
      currentStacks: state.stacks,
      conditionInfo: effect.conditionInfo,
      stateActive,
      cooldown: effect.cooldown,
      durationInfo: effect.durationInfo,
      trigger: effect.trigger,
      parseStatus: effect.parseStatus,
    };
  }

  const key = effect.stat as keyof TeamBuffValue;
  if (!(key in BUFF_FIELDS_MAP)) return null;

  const isShred = key === "resShred" || key === "resShredPhys" || key === "defShred";
  const reducing = effect.operation === "reduce_flat" || effect.operation === "reduce_percent";
  const signed = reducing && !isShred ? -effect.value : effect.value;

  const scope: BuffScope =
    effect.targetType === "party" ||
    effect.targetType === "all_allies" ||
    effect.targetType === "main_dps" ||
    effect.targetType === "enemy"
      ? "team"
      : fallbackScope ?? "self";

  const valueAtState = resolveRecordAtRuntime(
    { [key]: signed },
    { stacks: effect.stacks, conditionInfo: effect.conditionInfo },
    state
  );

  const cond = effect.condition?.description
    ? ` · ${effect.condition.description}`
    : "";

  return {
    id,
    name: `${setName} (${pieceCount}pc · ${count} pcs)`,
    source: "artifact",
    desc: `${effect.description}${cond}`,
    value: valueAtState as TeamBuffValue,
    scope,
    locked: !isOn,
    stacks: effect.stacks,
    currentStacks: state.stacks,
    conditionInfo: effect.conditionInfo,
    stateActive,
    cooldown: effect.cooldown,
    durationInfo: effect.durationInfo,
    trigger: effect.trigger,
    parseStatus: effect.parseStatus,
  };
}

/** All parsed artifact buff rows for a member's equipped pieces. */
function pieceArtifactBuffs(
  m: TeamMember,
  setId: string,
  count: number
): ActiveBuff[] {
  const set = findArtifactSet(setId);
  const parsed = parsedArtifactEffects.get(setId);
  const name = set?.name ?? setId;
  const out: ActiveBuff[] = [];

  const processTier = (tier: 2 | 4, parsedList: Effect[], fallbackDef?: { value?: Record<string, number>; desc: string; scope?: BuffScope; stacks?: EffectStackMeta; conditionInfo?: EffectConditionInfo; trigger?: string; cooldown?: EffectCooldownInfo; durationInfo?: EffectDurationInfo }) => {
    if (parsedList.length > 0) {
      const groups = new Map<string, Effect[]>();
      for (const e of parsedList) {
        const groupKey = `${e.targetType || "self"}::${e.conditionInfo?.type || "none"}::${e.conditionInfo?.label || "none"}`;
        const list = groups.get(groupKey) ?? [];
        list.push(e);
        groups.set(groupKey, list);
      }

      for (const [, effects] of groups) {
        const primary = effects[0];
        const lastPart = primary.id.split("-").pop();
        const id = `pieces-${setId}-${tier}pc-${lastPart}`;
        const isOn = m.enabled[id] !== false && effects.some((e) => e.enabled);
        const state = runtimeFor(primary.stacks, m.effectState?.[id] ?? m.effectState?.[`pieces-${setId}-${tier}pc`]);
        const stateFlag = stateFlagLabel(primary.conditionInfo);
        const stateActive =
          stateFlag !== undefined && !!m.effectState?.[id]?.flags?.[stateFlag];

        const combinedValue: TeamBuffValue = {};
        let talentLvMod: { talent: "na" | "skill" | "burst"; value: number; scope: BuffScope } | undefined = undefined;

        for (const e of effects) {
          if (e.stat === "talent_na" || e.stat === "talent_skill" || e.stat === "talent_burst") {
            talentLvMod = {
              talent: e.stat === "talent_na" ? "na" : e.stat === "talent_skill" ? "skill" : "burst",
              value: e.value,
              scope: e.targetType === "party" || e.targetType === "all_allies" ? "team" : "self",
            };
            continue;
          }

          const key = e.stat as keyof TeamBuffValue;
          if (!(key in BUFF_FIELDS_MAP)) continue;

          const isShred = key === "resShred" || key === "resShredPhys" || key === "defShred";
          const reducing = e.operation === "reduce_flat" || e.operation === "reduce_percent";
          const signed = reducing && !isShred ? -e.value : e.value;

          const valAtState = resolveRecordAtRuntime(
            { [key]: signed },
            { stacks: e.stacks, conditionInfo: e.conditionInfo },
            state
          );
          if (valAtState[key] !== undefined) {
            combinedValue[key] = (combinedValue[key] ?? 0) + valAtState[key];
          }
        }

        const scope: BuffScope =
          primary.targetType === "party" ||
          primary.targetType === "all_allies" ||
          primary.targetType === "main_dps" ||
          primary.targetType === "enemy"
            ? "team"
            : (fallbackDef?.scope ?? "self");

        out.push({
          id,
          name: `${name} (${tier}pc · ${count} pcs)`,
          source: "artifact",
          desc: primary.description || fallbackDef?.desc || name,
          value: combinedValue,
          scope,
          locked: !isOn,
          talentLv: talentLvMod,
          stacks: primary.stacks,
          currentStacks: state.stacks,
          conditionInfo: primary.conditionInfo,
          stateActive,
          cooldown: primary.cooldown,
          durationInfo: primary.durationInfo,
          trigger: primary.trigger,
          parseStatus: primary.parseStatus,
        });
      }
    } else if (fallbackDef?.value) {
      const id = `pieces-${setId}-${tier}pc`;
      const isOn = m.enabled[id] !== false;
      const state = runtimeFor(fallbackDef.stacks, m.effectState?.[id]);
      const stateFlag = stateFlagLabel(fallbackDef.conditionInfo);
      const stateActive =
        stateFlag !== undefined && !!m.effectState?.[id]?.flags?.[stateFlag];
      const valueAtState = resolveRecordAtRuntime(
        fallbackDef.value,
        { stacks: fallbackDef.stacks, conditionInfo: fallbackDef.conditionInfo },
        state
      );
      out.push({
        id,
        name: `${name} (${tier}pc · ${count} pieces)`,
        source: "artifact",
        desc: fallbackDef.desc,
        value: valueAtState as TeamBuffValue,
        scope: fallbackDef.scope ?? "self",
        locked: !isOn,
        stacks: fallbackDef.stacks,
        currentStacks: state.stacks,
        conditionInfo: fallbackDef.conditionInfo,
        stateActive,
        cooldown: fallbackDef.cooldown,
        durationInfo: fallbackDef.durationInfo,
        trigger: fallbackDef.trigger,
      });
    }
  };

  if (count >= 2) {
    processTier(2, parsed?.pc2 ?? [], set?.set2pc);
  }
  if (count >= 4) {
    processTier(4, parsed?.pc4 ?? [], set?.set4pc);
  }

  const amplifier = parsed?.amplifier;
  if (count >= 4 && amplifier) {
    const ampMeta: EffectStackMeta = {
      hasStacks: true,
      maximumStacks: amplifier.maxStacks,
      perStackPercent: amplifier.perStackPercent,
      thresholdPercent: amplifier.threshold,
      trigger: amplifier.trigger,
      duration: amplifier.duration,
      sourceText: "2-Piece Set Bonus amplifier",
    };
    for (const row of out) {
      if (row.source !== "artifact") continue;
      const ampState = runtimeFor(ampMeta, m.effectState?.[row.id]);
      const mult = (() => {
        if (ampMeta.perStackPercent !== undefined)
          return 1 + (ampMeta.perStackPercent / 100) * ampState.stacks;
        if (ampMeta.thresholdPercent && ampState.stacks >= ampMeta.thresholdPercent.at)
          return 1 + ampMeta.thresholdPercent.percent / 100;
        return 1;
      })();
      const scaled: TeamBuffValue = {};
      for (const [k, v] of Object.entries(row.value)) {
        scaled[k as keyof TeamBuffValue] = (v as number) * mult;
      }
      row.value = scaled;
      row.stacks = ampMeta;
      row.currentStacks = ampState.stacks;
      row.trigger = amplifier.trigger ?? row.trigger;
      if (amplifier.duration !== undefined) {
        row.durationInfo = { seconds: amplifier.duration };
      }
    }
  }

  return out;
}

/** All auto-computed buffs for a member (kit/weapons/artifacts), toggleable. */
export function memberBuffs(m: TeamMember): ActiveBuff[] {
  const out: ActiveBuff[] = [];
  const push = (id: string, def: TeamBuffDef, scope?: BuffScope, valueOverride?: TeamBuffValue, descOverride?: string) => {
    const value = valueOverride ?? (typeof def.value === "function" ? def.value(m) : { ...def.value });
    const isOn = m.enabled[id] !== false;
    const state = runtimeFor(def.stacks, m.effectState?.[id]);
    const stateFlag = stateFlagLabel(def.conditionInfo);
    const stateActive = stateFlag !== undefined && !!m.effectState?.[id]?.flags?.[stateFlag];
    const valueAtState = resolveRecordAtRuntime(
      value,
      { stacks: def.stacks, conditionInfo: def.conditionInfo },
      state
    );
    out.push({
      id,
      name: def.name,
      source: def.source,
      desc: descOverride ?? def.desc,
      value: valueAtState as TeamBuffValue,
      scope: scope ?? def.scope ?? "team",
      locked: !isOn,
      talentLv: def.talentLv
        ? { ...def.talentLv, scope: def.talentLv.scope ?? def.scope ?? "party" }
        : undefined,
      conditionTarget: def.conditionTarget,
      effectTarget: def.effectTarget,
      stacks: def.stacks,
      currentStacks: state.stacks,
      conditionInfo: def.conditionInfo,
      stateActive,
      cooldown: def.cooldown,
      durationInfo: def.durationInfo,
      trigger: def.trigger,
      parseStatus: def.parseStatus,
    });
  };

  const kitBuffs = SUPPORT_KITS[m.charName] ?? [];
  for (const def of kitBuffs) {
    if (def.fromCons !== undefined && !m.cons[def.fromCons - 1]) continue;
    if (def.artifactSet && !m.artifacts.some((a) => a.setId === def.artifactSet)) continue;
    if (def.weaponId && def.weaponId !== m.weaponId) continue;
    push(def.id, def);
  }

  // Multi-weapon processing
  const allWeapons = getMemberWeapons(m);
  if (allWeapons.length > 0) {
    for (const w of allWeapons) {
      if (!w.enabled) continue;
      if (w.weaponEffects && w.weaponEffects.length > 0) {
        out.push(...weaponInstanceToBuffs(w, m));
      } else {
        for (const def of WEAPON_PASSIVES) {
          if (weaponPassiveMatches(def, { ...m, weaponId: w.weaponId, weaponName: w.weaponName || m.weaponName })) {
            const value = refinedWeaponValue(def, { ...m, refinement: w.refinement });
            if (w.isPrimary || w.id === "w-primary") {
              push(def.id, def, undefined, value, `${def.desc} · R${w.refinement ?? 1}`);
            } else {
              const id = `weapon-${w.id}-${def.id}`;
              const isOn = m.enabled[id] !== false && w.enabled;
              const state = runtimeFor(def.stacks, w.effectState?.[id] ?? m.effectState?.[id]);
              const stateFlag = stateFlagLabel(def.conditionInfo);
              const stateActive = stateFlag !== undefined && !!(w.effectState?.[id]?.flags?.[stateFlag] ?? m.effectState?.[id]?.flags?.[stateFlag]);
              const valueAtState = resolveRecordAtRuntime(
                value,
                { stacks: def.stacks, conditionInfo: def.conditionInfo },
                state
              );
              const scope: BuffScope = w.target === "party" || w.target === "main-dps" ? "team" : (def.scope ?? "self");
              out.push({
                id,
                name: `${w.weaponName || def.name} (R${w.refinement || 1})`,
                source: def.source,
                desc: `${def.desc} · R${w.refinement || 1}`,
                value: valueAtState as TeamBuffValue,
                scope,
                locked: !isOn,
                talentLv: def.talentLv
                  ? { ...def.talentLv, scope: def.talentLv.scope ?? def.scope ?? "party" }
                  : undefined,
                conditionTarget: w.target === "enemy" ? "enemy" : def.conditionTarget,
                effectTarget: w.target === "enemy" ? "enemy" : def.effectTarget,
                stacks: def.stacks,
                currentStacks: state.stacks,
                conditionInfo: def.conditionInfo,
                stateActive,
                cooldown: def.cooldown,
                durationInfo: def.durationInfo,
                trigger: def.trigger,
                parseStatus: def.parseStatus,
              });
            }
          }
        }
      }
    }
  } else {
    const hasParsedWeaponEffects = (m.weaponEffects?.length ?? 0) > 0;
    for (const def of WEAPON_PASSIVES) {
      if (hasParsedWeaponEffects && weaponPassiveMatches(def, m)) continue;
      if (weaponPassiveMatches(def, m)) {
        const value = refinedWeaponValue(def, m);
        push(def.id, def, undefined, value, `${def.desc} · R${m.refinement ?? 1}`);
      }
    }
    out.push(...weaponEffectsToBuffs(m));
  }

  // Multi-artifact processing
  const allArtifacts = getMemberArtifacts(m);
  for (const art of allArtifacts) {
    if (!art.enabled) continue;
    out.push(...artifactInstanceToBuff(art, m));
  }

  /* five individual pieces → auto-detected 2pc/4pc bonuses */
  const pieceCounts: Record<string, number> = {};
  for (const setId of m.pieces ?? []) {
    if (!setId) continue;
    pieceCounts[setId] = (pieceCounts[setId] ?? 0) + 1;
  }
  for (const [setId, count] of Object.entries(pieceCounts)) {
    out.push(...pieceArtifactBuffs(m, setId, count));
  }

  return out;
}

/**
 * Aggregate every enabled buff across all members plus the team's free-form
 * rows and resonance. `resonanceOn` lets users disable an auto-detected
 * resonance; `extra` lets the caller inject resonance rows already resolved.
 */
export function aggregateTeam(
  members: TeamMember[],
  opts?: {
    resonanceOn?: Record<string, boolean>;
    resonanceBuffs?: EditableBuff[];
  }
): AggregatedBuffs {
  let total: TeamBuffValue = addBuff({}, {});
  const collect = (v: TeamBuffValue) => {
    total = addBuff(total, v);
  };

  for (const m of members) {
    if (!m.charName) continue;
    for (const buff of memberBuffs(m)) {
      if (buff.locked) continue;
      if (buff.scope !== "team") continue;
      collect(buff.value);
    }
    for (const b of m.buffs) {
      if (!b.on) continue;
      if (b.scope !== "team") continue;
      collect(b.value);
    }
  }

  if (opts?.resonanceBuffs) {
    for (const b of opts.resonanceBuffs) {
      if (!b.on) continue;
      collect(b.value);
    }
  }

  return total as AggregatedBuffs;
}

/**
 * Whether a kit buff is currently active for a member (respects the same
 * gates memberBuffs uses: constellation, artifact set, weapon id).
 */
export function kitBuffActive(m: TeamMember, def: TeamBuffDef): boolean {
  if (def.fromCons !== undefined && !m.cons[def.fromCons - 1]) return false;
  if (def.artifactSet && !m.artifacts.some((a) => a.setId === def.artifactSet)) return false;
  if (def.weaponId && def.weaponId !== m.weaponId) return false;
  return true;
}

/** Kit procs (passive/constellation damage) as DamageSources — enables
 *  Arlecchino C2 Balemoon Bloodfire to show as its own nuke row. */
export function kitProcSources(m: TeamMember): DamageSource[] {
  const out: DamageSource[] = [];
  const defs = SUPPORT_KITS[m.charName] ?? [];
  for (const def of defs) {
    if (!def.procDmg) continue;
    if (!kitBuffActive(m, def)) continue;
    if (m.enabled[def.id] === false) continue;
    out.push({
      key: `kit-${def.id}`,
      sourceKey: "combat2",
      group: def.fromCons !== undefined ? "const" : "passive",
      label: def.procDmg.label,
      skillName: def.name,
      mult: def.procDmg.mult,
      enabled: true,
      hits: 1,
    });
  }
  return out;
}

/** Blank free-form buff row for the editor. */
export function emptyBuff(): EditableBuff {
  return {
    id: `b-${Math.random().toString(36).slice(2, 8)}`,
    name: "Custom buff",
    source: "custom",
    value: {},
    scope: "team",
    on: true,
  };
}

/** Pull a catalog entry into a member's editable buffs. */
export function buffFromCatalog(c: CatalogBuff): EditableBuff {
  return {
    id: `b-${Math.random().toString(36).slice(2, 8)}`,
    name: c.name,
    desc: c.desc,
    source: "catalog",
    value: { ...c.value },
    scope: "team",
    on: true,
  };
}

/* ---------------- Transferred Buffs (Cross-Party Simulation) ---------------- */

export interface TransferredBuff {
  id: string;
  sourceCharName: string;
  sourceWeaponOrKit: string;
  targetCharId: string;
  name: string;
  desc?: string;
  value: Partial<AggregatedBuffs>;
  duration: number;
  remainingDuration: number;
  active: boolean;
  sourceStatSnapshot?: {
    stat: string;
    value: number;
  };
}

/** Create a new simulated transferred buff (e.g. TTDS R5 +48% ATK transfer or Key of Khaj-Nisut EM transfer) */
export function createTransferredBuff(
  sourceCharName: string,
  sourceWeaponOrKit: string,
  targetCharId: string,
  name: string,
  value: Partial<AggregatedBuffs>,
  duration = 10,
  desc?: string,
  sourceStatSnapshot?: { stat: string; value: number }
): TransferredBuff {
  return {
    id: `transferred-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sourceCharName,
    sourceWeaponOrKit,
    targetCharId,
    name,
    desc,
    value,
    duration,
    remainingDuration: duration,
    active: true,
    sourceStatSnapshot,
  };
}

