/**
 * Showcase Persistence & Storage Manager
 * Handles user-scoped LocalStorage persistence, max-4 showcase storage,
 * and JSON Import/Export with strict schema validation and versioning.
 *
 * Persists complete showcase state snapshots: Main DPS, active supports,
 * optional/bench supports, transferred buffs, fighting spirit, enemy state,
 * reactions, and food/potions.
 */

import type { EffectRuntimeState } from "./effect-state";
import type { ArtifactSlot, EditableBuff, TransferredBuff, WeaponInstance, ArtifactInstance } from "./team";
import type { Effect } from "./effects";

export const CURRENT_SCHEMA_VERSION = 1;
export const MAX_SAVED_SHOWCASES = 4;

const STORAGE_KEY_PREFIX = "lunette_showcase_";

export interface SavedMemberConfig {
  id: string;
  charName: string;
  charId?: string;
  element?: string;
  weaponType?: string;
  weaponId: string;
  weaponName?: string;
  weaponLevel?: number;
  weaponAscension?: number;
  weaponBaseAtk?: number;
  refinement: number;
  cons: boolean[];
  level: number;
  ascension?: number;
  talentLevels?: { na: number; skill: number; burst: number };
  pieces: string[];
  artifacts?: ArtifactSlot[];
  enabled: Record<string, boolean>;
  stats?: Record<string, number>;
  statRaws?: Record<string, string>;
  buffs?: EditableBuff[];
  weaponEffects?: Effect[];
  effectState?: Record<string, EffectRuntimeState>;
  isOptional?: boolean;
  isBench?: boolean;
  role?: string;
  fieldType?: "onfield" | "offfield";
  weapons?: WeaponInstance[];
  artifactList?: ArtifactInstance[];
  collapsed?: boolean;
}

export interface SavedShowcase {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
  dps: {
    charName: string;
    charLv: number;
    ascension?: number;
    weaponId: string;
    weaponLevel?: number;
    weaponAscension?: number;
    refinement: number;
    cons: boolean[];
    talentLevels: { na: number; skill: number; burst: number };
    pieces: string[];
    scaleStat: "atk" | "def" | "hp" | "em";
    statRaws: Record<string, string>;
    enabled?: Record<string, boolean>;
    effectState?: Record<string, EffectRuntimeState>;
    weaponEffectToggles?: Record<string, boolean>;
    fightingSpirit?: number;
    baseline?: string;
    weapons?: WeaponInstance[];
    artifactList?: ArtifactInstance[];
  };
  supports: SavedMemberConfig[];
  optionalSupports?: SavedMemberConfig[];
  transferredBuffs?: TransferredBuff[];
  enemy: {
    id: string;
    name: string;
    level: number;
    hp: number;
    resMap: Record<string, number>;
    coopPlayerCount: number;
    stateId?: string;
    stacks?: number;
    dmgType?: "elemental" | "physical";
    resPhys?: number;
  };
  reaction: {
    aura: string;
    triggerElement: string;
    selectedReactionId: string;
    enabled: boolean;
    reactionCore?: boolean;
  };
  food?: {
    foodPick: Record<string, string>;
    potionPick: string;
  };
  customStats?: Record<string, number>;
  cachedPreview?: {
    critHit: number;
    nonCrit: number;
    avgHit: number;
    baselineLabel: string;
  };
  uiState?: {
    activeTab?: "crit" | "showcase";
    sections?: Record<string, boolean>;
    memberCollapsed?: Record<string, boolean>;
    critTab?: Record<string, any>;
  };
}

function getStorageKey(type: "active" | "saved", userId: string = "default"): string {
  return `${STORAGE_KEY_PREFIX}${type}_${userId}`;
}

/**
 * Load all saved showcases for the given user.
 */
export function getSavedShowcases(userId: string = "default"): SavedShowcase[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getStorageKey("saved", userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s) => s && s.id && s.dps);
  } catch {
    return [];
  }
}

/**
 * Save or overwrite a showcase. Enforces MAX_SAVED_SHOWCASES = 4.
 */
export function saveShowcase(
  data: Omit<SavedShowcase, "id" | "createdAt" | "updatedAt" | "schemaVersion">,
  targetId?: string,
  userId: string = "default"
): { success: boolean; error?: string; showcase?: SavedShowcase } {
  if (typeof window === "undefined") return { success: false, error: "Window unavailable" };

  try {
    const existing = getSavedShowcases(userId);
    const now = new Date().toISOString();

    if (targetId) {
      // Overwrite existing showcase
      const index = existing.findIndex((s) => s.id === targetId);
      if (index === -1) {
        return { success: false, error: "Target showcase not found to overwrite" };
      }
      const updated: SavedShowcase = {
        ...data,
        id: targetId,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: existing[index].createdAt,
        updatedAt: now,
      };
      existing[index] = updated;
      localStorage.setItem(getStorageKey("saved", userId), JSON.stringify(existing));
      return { success: true, showcase: updated };
    }

    // Save as new showcase
    if (existing.length >= MAX_SAVED_SHOWCASES) {
      return {
        success: false,
        error: `Limit reached (${MAX_SAVED_SHOWCASES}/${MAX_SAVED_SHOWCASES}). Delete or overwrite an existing showcase.`,
      };
    }

    const newShowcase: SavedShowcase = {
      ...data,
      id: `sc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: now,
      updatedAt: now,
    };

    existing.push(newShowcase);
    localStorage.setItem(getStorageKey("saved", userId), JSON.stringify(existing));
    return { success: true, showcase: newShowcase };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save showcase",
    };
  }
}

/**
 * Delete a saved showcase by ID.
 */
export function deleteShowcase(id: string, userId: string = "default"): boolean {
  if (typeof window === "undefined") return false;
  try {
    const existing = getSavedShowcases(userId);
    const filtered = existing.filter((s) => s.id !== id);
    if (filtered.length === existing.length) return false;
    localStorage.setItem(getStorageKey("saved", userId), JSON.stringify(filtered));
    return true;
  } catch {
    return false;
  }
}

/**
 * Rename a saved showcase by ID.
 */
export function renameShowcase(id: string, newTitle: string, userId: string = "default"): boolean {
  if (typeof window === "undefined") return false;
  try {
    const existing = getSavedShowcases(userId);
    const item = existing.find((s) => s.id === id);
    if (!item) return false;
    item.title = newTitle.trim() || item.title;
    item.updatedAt = new Date().toISOString();
    localStorage.setItem(getStorageKey("saved", userId), JSON.stringify(existing));
    return true;
  } catch {
    return false;
  }
}

/**
 * Export a showcase configuration as a formatted JSON string.
 */
export function exportShowcaseToJSON(showcase: SavedShowcase): string {
  const exportPayload = {
    appName: "Lunette Genshin Showcase",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    showcase,
  };
  return JSON.stringify(exportPayload, null, 2);
}

/**
 * Sanitize a raw showcase snapshot (e.g. from JSON import or local storage)
 * ensuring full backward compatibility and schema validation.
 */
export function sanitizeShowcaseSnapshot(sc: any): SavedShowcase {
  if (!sc || typeof sc !== "object") {
    throw new Error("Invalid showcase snapshot: object expected");
  }

  // Combine supports and optionalSupports if split in source JSON
  const rawSupports: any[] = Array.isArray(sc.supports)
    ? [...sc.supports, ...(Array.isArray(sc.optionalSupports) ? sc.optionalSupports : [])]
    : Array.isArray(sc.optionalSupports)
      ? sc.optionalSupports
      : [];

  const sanitizedSupports: SavedMemberConfig[] = rawSupports.map((sup, idx) => {
    const sanitizedWeapons: WeaponInstance[] = Array.isArray(sup.weapons) && sup.weapons.length > 0
      ? sup.weapons.map((w: any, wIdx: number) => ({
          id: w.id || `w-${wIdx}`,
          weaponId: w.weaponId || "",
          weaponName: w.weaponName || undefined,
          weaponType: w.weaponType || undefined,
          weaponBaseAtk: w.weaponBaseAtk !== undefined ? Number(w.weaponBaseAtk) : undefined,
          weaponLevel: w.weaponLevel !== undefined ? Number(w.weaponLevel) : 90,
          weaponAscension: w.weaponAscension !== undefined ? Number(w.weaponAscension) : 6,
          refinement: Number(w.refinement) || 1,
          enabled: w.enabled !== false,
          target: w.target || "self",
          weaponEffects: Array.isArray(w.weaponEffects) ? w.weaponEffects : undefined,
          effectState: w.effectState && typeof w.effectState === "object" ? w.effectState : undefined,
          isPrimary: w.isPrimary !== undefined ? Boolean(w.isPrimary) : wIdx === 0,
        }))
      : sup.weaponId
        ? [
            {
              id: "w-primary",
              weaponId: sup.weaponId,
              weaponName: sup.weaponName,
              weaponType: sup.weaponType,
              weaponBaseAtk: sup.weaponBaseAtk,
              weaponLevel: sup.weaponLevel,
              weaponAscension: sup.weaponAscension,
              refinement: Number(sup.refinement) || 1,
              enabled: true,
              target: "self" as const,
              weaponEffects: sup.weaponEffects,
              effectState: sup.effectState,
              isPrimary: true,
            },
          ]
        : [];

    const sanitizedArtifactList: ArtifactInstance[] = Array.isArray(sup.artifactList) && sup.artifactList.length > 0
      ? sup.artifactList.map((a: any, aIdx: number) => ({
          id: a.id || `art-${aIdx}`,
          setId: a.setId || "",
          setName: a.setName || undefined,
          bonus: a.bonus === "2pc" ? "2pc" : "4pc",
          enabled: a.enabled !== false,
          target: a.target || "self",
          isPrimary: a.isPrimary !== undefined ? Boolean(a.isPrimary) : aIdx === 0,
          buffs: Array.isArray(a.buffs) ? a.buffs : undefined,
        }))
      : Array.isArray(sup.artifacts) && sup.artifacts.length > 0
        ? sup.artifacts.map((a: any, aIdx: number) => ({
            id: `art-slot-${aIdx}`,
            setId: a.setId || "",
            bonus: a.bonus === "2pc" ? "2pc" : "4pc",
            enabled: a.on !== false,
            target: "self" as const,
            isPrimary: aIdx === 0,
          }))
        : [];

    return {
      id: sup.id || `m${idx}`,
      charName: sup.charName || "",
      charId: sup.charId || undefined,
      element: sup.element || undefined,
      weaponType: sup.weaponType || undefined,
      weaponId: sup.weaponId || (sanitizedWeapons[0]?.weaponId ?? ""),
      weaponName: sup.weaponName || sanitizedWeapons[0]?.weaponName,
      weaponLevel: sup.weaponLevel !== undefined ? Number(sup.weaponLevel) : (sanitizedWeapons[0]?.weaponLevel ?? 90),
      weaponAscension: sup.weaponAscension !== undefined ? Number(sup.weaponAscension) : (sanitizedWeapons[0]?.weaponAscension ?? 6),
      weaponBaseAtk: sup.weaponBaseAtk !== undefined ? Number(sup.weaponBaseAtk) : sanitizedWeapons[0]?.weaponBaseAtk,
      refinement: Number(sup.refinement) || sanitizedWeapons[0]?.refinement || 1,
      cons: Array.isArray(sup.cons) ? sup.cons.slice(0, 6) : [false, false, false, false, false, false],
      level: Number(sup.level) || 90,
      ascension: sup.ascension !== undefined ? Number(sup.ascension) : 6,
      talentLevels: sup.talentLevels || { na: 10, skill: 10, burst: 10 },
      pieces: Array.isArray(sup.pieces) ? sup.pieces.slice(0, 5) : ["", "", "", "", ""],
      artifacts: Array.isArray(sup.artifacts) ? sup.artifacts : [],
      enabled: sup.enabled && typeof sup.enabled === "object" ? sup.enabled : {},
      stats: sup.stats && typeof sup.stats === "object" ? sup.stats : undefined,
      statRaws: sup.statRaws && typeof sup.statRaws === "object" ? sup.statRaws : undefined,
      buffs: Array.isArray(sup.buffs) ? sup.buffs : [],
      weaponEffects: Array.isArray(sup.weaponEffects) ? sup.weaponEffects : undefined,
      effectState: sup.effectState && typeof sup.effectState === "object" ? sup.effectState : undefined,
      isOptional: sup.isOptional !== undefined ? Boolean(sup.isOptional) : idx >= 3,
      isBench: sup.isBench !== undefined ? Boolean(sup.isBench) : undefined,
      role: sup.role || (idx < 3 ? "support" : "optional"),
      fieldType: sup.fieldType || (idx < 3 ? "onfield" : "offfield"),
      weapons: sanitizedWeapons,
      artifactList: sanitizedArtifactList,
      collapsed: sup.collapsed !== undefined ? Boolean(sup.collapsed) : undefined,
    };
  });

  const sanitizedTransferredBuffs: TransferredBuff[] = Array.isArray(sc.transferredBuffs)
    ? sc.transferredBuffs.map((tb: any) => ({
        id: tb.id || `transferred-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceCharName: tb.sourceCharName || "",
        sourceWeaponOrKit: tb.sourceWeaponOrKit || "",
        targetCharId: tb.targetCharId || "main-dps",
        name: tb.name || "Transferred Buff",
        desc: tb.desc,
        value: tb.value || {},
        duration: Number(tb.duration) || 10,
        remainingDuration: Number(tb.remainingDuration) || Number(tb.duration) || 10,
        active: tb.active !== false,
      }))
    : [];

  const dpsData = sc.dps || {};
  const sanitizedDpsWeapons: WeaponInstance[] = Array.isArray(dpsData.weapons) && dpsData.weapons.length > 0
    ? dpsData.weapons.map((w: any, wIdx: number) => ({
        id: w.id || `w-${wIdx}`,
        weaponId: w.weaponId || "",
        weaponName: w.weaponName || undefined,
        weaponType: w.weaponType || undefined,
        weaponBaseAtk: w.weaponBaseAtk !== undefined ? Number(w.weaponBaseAtk) : undefined,
        weaponLevel: w.weaponLevel !== undefined ? Number(w.weaponLevel) : 90,
        weaponAscension: w.weaponAscension !== undefined ? Number(w.weaponAscension) : 6,
        refinement: Number(w.refinement) || 1,
        enabled: w.enabled !== false,
        target: w.target || "self",
        weaponEffects: Array.isArray(w.weaponEffects) ? w.weaponEffects : undefined,
        effectState: w.effectState && typeof w.effectState === "object" ? w.effectState : undefined,
        isPrimary: w.isPrimary !== undefined ? Boolean(w.isPrimary) : wIdx === 0,
      }))
    : dpsData.weaponId
      ? [
          {
            id: "w-primary",
            weaponId: dpsData.weaponId,
            weaponLevel: dpsData.weaponLevel !== undefined ? Number(dpsData.weaponLevel) : 90,
            weaponAscension: dpsData.weaponAscension !== undefined ? Number(dpsData.weaponAscension) : 6,
            refinement: Number(dpsData.refinement) || 1,
            enabled: true,
            target: "self" as const,
            isPrimary: true,
          },
        ]
      : [];

  const sanitizedDpsArtifactList: ArtifactInstance[] = Array.isArray(dpsData.artifactList) && dpsData.artifactList.length > 0
    ? dpsData.artifactList.map((a: any, aIdx: number) => ({
        id: a.id || `art-${aIdx}`,
        setId: a.setId || "",
        setName: a.setName || undefined,
        bonus: a.bonus === "2pc" ? "2pc" : "4pc",
        enabled: a.enabled !== false,
        target: a.target || "self",
        isPrimary: a.isPrimary !== undefined ? Boolean(a.isPrimary) : aIdx === 0,
        buffs: Array.isArray(a.buffs) ? a.buffs : undefined,
      }))
    : [];

  // Sanitize complete showcase snapshot
  const sanitized: SavedShowcase = {
    id: sc.id || `sc_import_${Date.now()}`,
    title: (sc.title || `${dpsData.charName || "DPS"} Showcase`).trim(),
    createdAt: sc.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    dps: {
      charName: dpsData.charName || "",
      charLv: Number(dpsData.charLv) || 90,
      ascension: dpsData.ascension !== undefined ? Number(dpsData.ascension) : 6,
      weaponId: dpsData.weaponId || (sanitizedDpsWeapons[0]?.weaponId ?? ""),
      weaponLevel: dpsData.weaponLevel !== undefined ? Number(dpsData.weaponLevel) : (sanitizedDpsWeapons[0]?.weaponLevel ?? 90),
      weaponAscension: dpsData.weaponAscension !== undefined ? Number(dpsData.weaponAscension) : (sanitizedDpsWeapons[0]?.weaponAscension ?? 6),
      refinement: Number(dpsData.refinement) || sanitizedDpsWeapons[0]?.refinement || 1,
      cons: Array.isArray(dpsData.cons) ? dpsData.cons.slice(0, 6) : [false, false, false, false, false, false],
      talentLevels: dpsData.talentLevels || { na: 10, skill: 10, burst: 10 },
      pieces: Array.isArray(dpsData.pieces) ? dpsData.pieces.slice(0, 5) : ["", "", "", "", ""],
      scaleStat: dpsData.scaleStat || "atk",
      statRaws: dpsData.statRaws || {},
      enabled: dpsData.enabled && typeof dpsData.enabled === "object" ? dpsData.enabled : {},
      effectState: dpsData.effectState && typeof dpsData.effectState === "object" ? dpsData.effectState : {},
      weaponEffectToggles: dpsData.weaponEffectToggles && typeof dpsData.weaponEffectToggles === "object" ? dpsData.weaponEffectToggles : {},
      fightingSpirit: dpsData.fightingSpirit !== undefined ? Number(dpsData.fightingSpirit) : 200,
      baseline: dpsData.baseline || "burst",
      weapons: sanitizedDpsWeapons,
      artifactList: sanitizedDpsArtifactList,
    },
    supports: sanitizedSupports,
    transferredBuffs: sanitizedTransferredBuffs,
    enemy: {
      id: sc.enemy?.id || "normal",
      name: sc.enemy?.name || "Standard Enemy",
      level: Number(sc.enemy?.level) || 90,
      hp: Number(sc.enemy?.hp) || 5000000,
      resMap: sc.enemy?.resMap || {},
      coopPlayerCount: Number(sc.enemy?.coopPlayerCount) || 1,
      stateId: sc.enemy?.stateId || undefined,
      stacks: sc.enemy?.stacks !== undefined ? Number(sc.enemy?.stacks) : 0,
      dmgType: sc.enemy?.dmgType || "elemental",
      resPhys: sc.enemy?.resPhys !== undefined ? Number(sc.enemy?.resPhys) : undefined,
    },
    reaction: {
      aura: sc.reaction?.aura || "",
      triggerElement: sc.reaction?.triggerElement || "",
      selectedReactionId: sc.reaction?.selectedReactionId || "no-reaction",
      enabled: Boolean(sc.reaction?.enabled),
      reactionCore: sc.reaction?.reactionCore !== false,
    },
    food: sc.food ? {
      foodPick: sc.food.foodPick && typeof sc.food.foodPick === "object" ? sc.food.foodPick : {},
      potionPick: sc.food.potionPick || "",
    } : undefined,
    customStats: sc.customStats || {},
    cachedPreview: sc.cachedPreview,
    uiState: sc.uiState && typeof sc.uiState === "object" ? sc.uiState : undefined,
  };

  return sanitized;
}

/**
 * Validate and import a showcase from a JSON string.
 */
export function importShowcaseFromJSON(jsonStr: string): {
  success: boolean;
  error?: string;
  showcase?: SavedShowcase;
} {
  try {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== "object") {
      return { success: false, error: "Invalid JSON format: root is not an object" };
    }

    const sc: SavedShowcase = parsed.showcase ?? parsed;

    // Validate schema requirements
    if (!sc.dps || typeof sc.dps !== "object") {
      return { success: false, error: "Invalid schema: missing DPS configuration" };
    }
    if (typeof sc.dps.charName !== "string") {
      return { success: false, error: "Invalid schema: DPS character name is required" };
    }

    const sanitized = sanitizeShowcaseSnapshot(sc);
    return { success: true, showcase: sanitized };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? `JSON parse error: ${err.message}` : "Failed to parse JSON file",
    };
  }
}

/**
 * Save active live showcase state to localStorage for persistence across browser refreshes.
 */
export function saveActiveShowcaseState(state: any, userId: string = "default"): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(getStorageKey("active", userId), JSON.stringify(state));
  } catch {
    // ignore
  }
}

/**
 * Retrieve active live showcase state from localStorage.
 */
export function getActiveShowcaseState(userId: string = "default"): any | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(getStorageKey("active", userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
