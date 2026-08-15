/* Artifact Set Builder and Conflict Resolution Engine for Genshin Impact Showcase */

export type ArtifactSlotIndex = 0 | 1 | 2 | 3 | 4; // 0: Flower, 1: Plume, 2: Sands, 3: Goblet, 4: Circlet

export const ARTIFACT_SLOT_NAMES: readonly string[] = ["Flower", "Plume", "Sands", "Goblet", "Circlet"];

/** Slot preference for constructing sets: Flower (0), Plume (1), Sands (2), Circlet (4), Goblet (3).
 * Goblet is placed last to preserve off-piece elemental DMG goblets whenever possible.
 */
export const SET_SLOT_PRIORITY: readonly ArtifactSlotIndex[] = [0, 1, 2, 4, 3];

/** Map of slot index (0..4) to Genshin relic suffix (4: Flower, 2: Plume, 5: Sands, 1: Goblet, 3: Circlet) */
export const SLOT_INDEX_TO_RELIC_SUFFIX: Record<ArtifactSlotIndex, string> = {
  0: "4", // Flower
  1: "2", // Plume
  2: "5", // Sands
  3: "1", // Goblet
  4: "3", // Circlet
};

/** Get the slot-specific icon URL for an artifact set and slot */
export function getArtifactSlotIcon(
  setOrIcon: { icon?: string; iconFlower?: string; iconPlume?: string; iconSands?: string; iconGoblet?: string; iconCirclet?: string } | string | undefined,
  slot: ArtifactSlotIndex | number
): string {
  if (!setOrIcon) return "";
  const slotIdx = (typeof slot === "number" ? Math.max(0, Math.min(4, Math.floor(slot))) : 0) as ArtifactSlotIndex;
  
  if (typeof setOrIcon === "object") {
    if (slotIdx === 0 && setOrIcon.iconFlower) return setOrIcon.iconFlower;
    if (slotIdx === 1 && setOrIcon.iconPlume) return setOrIcon.iconPlume;
    if (slotIdx === 2 && setOrIcon.iconSands) return setOrIcon.iconSands;
    if (slotIdx === 3 && setOrIcon.iconGoblet) return setOrIcon.iconGoblet;
    if (slotIdx === 4 && setOrIcon.iconCirclet) return setOrIcon.iconCirclet;
  }

  const rawIcon = typeof setOrIcon === "string" ? setOrIcon : setOrIcon.icon || "";
  if (!rawIcon) return "";

  // If rawIcon contains "UI_RelicIcon_\d+_\d", replace the trailing _\d with the slot's suffix
  const match = /UI_RelicIcon_(\d+)_\d/.exec(rawIcon);
  if (match) {
    const relicId = match[1];
    const suffix = SLOT_INDEX_TO_RELIC_SUFFIX[slotIdx] || "1";
    return `https://enka.network/ui/UI_RelicIcon_${relicId}_${suffix}.png`;
  }

  if (rawIcon.startsWith("http://") || rawIcon.startsWith("https://") || rawIcon.startsWith("/")) {
    return rawIcon;
  }

  return `https://enka.network/ui/${rawIcon}.png`;
}

/** Human-readable fallback for artifact set ID */
export function formatArtifactSetName(setId: string): string {
  if (!setId) return "";
  return setId
    .replace(/^pieces-/, "")
    .replace(/-2pc$/, "")
    .replace(/-4pc$/, "")
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export interface ArtifactPlanResult {
  targetSetId: string;
  targetSetName: string;
  targetCount: 2 | 4;
  currentMatchingCount: number;
  currentOtherCount: number;
  currentEmptyCount: number;
  
  /** Whether the loadout already contains at least targetCount pieces from targetSetId */
  alreadySatisfied: boolean;
  
  /** Whether targetCount can be reached purely by filling empty slots without replacing any existing piece */
  canReachWithoutReplacement: boolean;
  
  /** Safe loadout: fills empty slots only, preserving all existing pieces */
  nonDestructivePieces: string[];
  nonDestructiveMatchingCount: number;
  nonDestructiveAddedCount: number;
  
  /** Full target loadout: fills empty slots and replaces minimum necessary non-set pieces */
  replacementPieces: string[];
  replacementMatchingCount: number;
  replacedSlotIndices: ArtifactSlotIndex[];
}

/** Compute the plan for applying 2pc or 4pc of a set to a 5-slot loadout */
export function planArtifactSetApplication(
  currentPieces: string[],
  targetSetId: string,
  targetSetName: string,
  targetCount: 2 | 4
): ArtifactPlanResult {
  // Normalize pieces to 5 slots
  const pieces: string[] = [
    currentPieces[0] ?? "",
    currentPieces[1] ?? "",
    currentPieces[2] ?? "",
    currentPieces[3] ?? "",
    currentPieces[4] ?? "",
  ];

  let currentMatchingCount = 0;
  let currentOtherCount = 0;
  let currentEmptyCount = 0;

  for (let i = 0; i < 5; i++) {
    const s = pieces[i];
    if (s === targetSetId) {
      currentMatchingCount++;
    } else if (s === "") {
      currentEmptyCount++;
    } else {
      currentOtherCount++;
    }
  }

  // If already satisfied
  if (currentMatchingCount >= targetCount) {
    return {
      targetSetId,
      targetSetName,
      targetCount,
      currentMatchingCount,
      currentOtherCount,
      currentEmptyCount,
      alreadySatisfied: true,
      canReachWithoutReplacement: true,
      nonDestructivePieces: [...pieces],
      nonDestructiveMatchingCount: currentMatchingCount,
      nonDestructiveAddedCount: 0,
      replacementPieces: [...pieces],
      replacementMatchingCount: currentMatchingCount,
      replacedSlotIndices: [],
    };
  }

  const needed = targetCount - currentMatchingCount;

  // Find empty slots in priority order
  const emptySlots: ArtifactSlotIndex[] = [];
  for (const slot of SET_SLOT_PRIORITY) {
    if (pieces[slot] === "") {
      emptySlots.push(slot);
    }
  }

  // Find other non-set slots in priority order
  const otherSlots: ArtifactSlotIndex[] = [];
  for (const slot of SET_SLOT_PRIORITY) {
    if (pieces[slot] !== "" && pieces[slot] !== targetSetId) {
      otherSlots.push(slot);
    }
  }

  // 1. Non-destructive plan (fill empty slots only)
  const nonDestructive = [...pieces];
  const slotsToFillNonDestructive = emptySlots.slice(0, needed);
  for (const slot of slotsToFillNonDestructive) {
    nonDestructive[slot] = targetSetId;
  }
  const nonDestructiveMatchingCount = currentMatchingCount + slotsToFillNonDestructive.length;
  const nonDestructiveAddedCount = slotsToFillNonDestructive.length;

  // 2. Full target plan (fill empty slots first, then replace minimum necessary)
  const replacement = [...pieces];
  const replacedSlotIndices: ArtifactSlotIndex[] = [];

  // Fill all available empty slots first
  for (const slot of emptySlots) {
    if (emptySlots.indexOf(slot) < needed) {
      replacement[slot] = targetSetId;
    }
  }

  const remainingNeeded = needed - emptySlots.length;
  if (remainingNeeded > 0) {
    const slotsToReplace = otherSlots.slice(0, remainingNeeded);
    for (const slot of slotsToReplace) {
      replacement[slot] = targetSetId;
      replacedSlotIndices.push(slot);
    }
  }

  const canReachWithoutReplacement = emptySlots.length >= needed;

  return {
    targetSetId,
    targetSetName,
    targetCount,
    currentMatchingCount,
    currentOtherCount,
    currentEmptyCount,
    alreadySatisfied: false,
    canReachWithoutReplacement,
    nonDestructivePieces: nonDestructive,
    nonDestructiveMatchingCount,
    nonDestructiveAddedCount,
    replacementPieces: replacement,
    replacementMatchingCount: targetCount,
    replacedSlotIndices,
  };
}
