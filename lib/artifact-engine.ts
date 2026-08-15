/* Artifact Engine for Genshin Impact Showcase & Damage Calculator */

import {
  ARTIFACT_MAX_LEVEL_BY_RARITY,
  getArtifactMainStatValue,
  getSubstatRollValue,
  SubstatTier,
  VALID_MAIN_STATS_BY_SLOT,
  ArtifactSlotType,
} from "./artifact-db";
import type { ArtifactPieceState } from "./models";

export interface ArtifactSubstatRollHistory {
  stat: string;
  rolls: { tier: SubstatTier; value: number }[];
}

export interface DetailedArtifactPiece {
  id: string;
  slot: ArtifactSlotType;
  setId: string;
  setName: string;
  rarity: number; // 1-5
  level: number; // 0 to ARTIFACT_MAX_LEVEL_BY_RARITY[rarity]
  mainStat: string;
  mainStatValue: number;
  substats: {
    stat: string;
    value: number;
    rolls: number;
    rollHistory: SubstatTier[];
  }[];
  locked: boolean;
  customMode: boolean;
}

/** Calculate Crit Value of an artifact piece or list of pieces */
export function calculateCritValue(substats: { stat: string; value: number }[]): number {
  let critRate = 0;
  let critDmg = 0;
  for (const sub of substats) {
    if (sub.stat === "critRate" || sub.stat === "CRIT Rate%" || sub.stat === "critRate%") {
      critRate += sub.value;
    } else if (sub.stat === "critDmg" || sub.stat === "CRIT DMG%" || sub.stat === "critDmg%") {
      critDmg += sub.value;
    }
  }
  return Number((critRate * 2 + critDmg).toFixed(1));
}

/** Create a default artifact piece for a slot */
export function createDefaultArtifactPiece(
  slot: ArtifactSlotType,
  setId: string = "",
  setName: string = "None",
  rarity: number = 5
): DetailedArtifactPiece {
  const defaultMainStat = VALID_MAIN_STATS_BY_SLOT[slot][0] || "atkFlat";
  const mainStatValue = getArtifactMainStatValue(rarity, defaultMainStat, 20);

  return {
    id: `${slot}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    slot,
    setId,
    setName,
    rarity,
    level: rarity === 5 ? 20 : ARTIFACT_MAX_LEVEL_BY_RARITY[rarity] || 4,
    mainStat: defaultMainStat,
    mainStatValue,
    substats: [],
    locked: false,
    customMode: false,
  };
}

/** Smart Set Application Algorithm
 * Replaces pieces intelligently:
 * 1. Checks empty slots first
 * 2. Preserves off-set Goblets if requested
 * 3. Never replaces locked artifacts
 * 4. Minimizes total replacements needed
 */
export interface ApplySetResult {
  updatedPieces: DetailedArtifactPiece[];
  replacedSlots: ArtifactSlotType[];
  needsUserConfirmation: boolean;
  confirmationMessage?: string;
}

export function applyArtifactSetBonus(
  currentPieces: DetailedArtifactPiece[],
  targetSetId: string,
  targetSetName: string,
  targetPieces: 1 | 2 | 4
): ApplySetResult {
  const slotOrder: ArtifactSlotType[] = ["flower", "plume", "sands", "goblet", "circlet"];
  const pieceMap = new Map<ArtifactSlotType, DetailedArtifactPiece>();

  for (const p of currentPieces) {
    pieceMap.set(p.slot, { ...p });
  }

  // Count how many pieces of targetSetId currently exist
  let currentMatchingCount = 0;
  for (const p of currentPieces) {
    if (p.setId === targetSetId) currentMatchingCount++;
  }

  if (currentMatchingCount >= targetPieces) {
    return {
      updatedPieces: Array.from(pieceMap.values()),
      replacedSlots: [],
      needsUserConfirmation: false,
    };
  }

  const needed = targetPieces - currentMatchingCount;
  const replacedSlots: ArtifactSlotType[] = [];
  const candidatesToReplace: ArtifactSlotType[] = [];

  // Preference for filling set: Flower, Plume, Sands, Circlet, then Goblet last (to preserve off-set Goblet)
  const prioritySlots: ArtifactSlotType[] = ["flower", "plume", "sands", "circlet", "goblet"];

  for (const slot of prioritySlots) {
    if (candidatesToReplace.length >= needed) break;
    const existing = pieceMap.get(slot);
    if (!existing || (!existing.setId && !existing.locked)) {
      candidatesToReplace.push(slot);
    } else if (existing.setId !== targetSetId && !existing.locked) {
      candidatesToReplace.push(slot);
    }
  }

  if (candidatesToReplace.length < needed) {
    return {
      updatedPieces: Array.from(pieceMap.values()),
      replacedSlots: [],
      needsUserConfirmation: true,
      confirmationMessage: `Cannot apply ${targetPieces}pc ${targetSetName} without replacing locked artifacts. Please unlock artifacts first.`,
    };
  }

  for (let i = 0; i < needed; i++) {
    const slot = candidatesToReplace[i];
    const existing = pieceMap.get(slot);
    const piece = existing
      ? { ...existing, setId: targetSetId, setName: targetSetName }
      : createDefaultArtifactPiece(slot, targetSetId, targetSetName, 5);

    pieceMap.set(slot, piece);
    replacedSlots.push(slot);
  }

  return {
    updatedPieces: slotOrder.map((s) => pieceMap.get(s) || createDefaultArtifactPiece(s)),
    replacedSlots,
    needsUserConfirmation: false,
  };
}
