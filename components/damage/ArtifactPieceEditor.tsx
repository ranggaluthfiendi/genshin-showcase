"use client";

import React, { useState } from "react";
import {
  ARTIFACT_MAX_LEVEL_BY_RARITY,
  getArtifactMainStatValue,
  getSubstatRollValue,
  STAT_LABELS,
  VALID_MAIN_STATS_BY_SLOT,
  ArtifactSlotType,
  SubstatTier,
} from "@/lib/artifact-db";
import { calculateCritValue } from "@/lib/artifact-engine";
import { Chip, PieceIcon, XIcon, LockIcon, UnlockIcon } from "@/components/damage/ui";
import { PickerModal } from "@/components/damage/PickerModal";

export interface ArtifactSubstatState {
  stat: string;
  value: number;
  rolls: number;
  rollHistory: SubstatTier[];
}

export interface ArtifactPieceProps {
  slot: ArtifactSlotType;
  setId: string;
  setName: string;
  rarity: number; // 1-5
  level: number;
  mainStat: string;
  mainStatValue: number;
  substats: ArtifactSubstatState[];
  locked: boolean;
  onUpdate: (updated: {
    slot: ArtifactSlotType;
    rarity: number;
    level: number;
    mainStat: string;
    mainStatValue: number;
    substats: ArtifactSubstatState[];
    locked: boolean;
  }) => void;
  accent: string;
}

export function ArtifactPieceEditor({
  slot,
  setId,
  setName,
  rarity = 5,
  level = 20,
  mainStat,
  mainStatValue,
  substats = [],
  locked = false,
  onUpdate,
  accent,
}: ArtifactPieceProps) {
  const [openModal, setOpenModal] = useState(false);

  const maxLevel = ARTIFACT_MAX_LEVEL_BY_RARITY[rarity] ?? 20;
  const clampedLevel = Math.min(level, maxLevel);

  const validMainStats = VALID_MAIN_STATS_BY_SLOT[slot] || ["atkFlat"];
  const currentMainStat = mainStat || validMainStats[0];

  const calculatedMainValue = getArtifactMainStatValue(rarity, currentMainStat, clampedLevel);
  const critValue = calculateCritValue(substats);

  const handleRarityChange = (newRarity: number) => {
    const newMaxLv = ARTIFACT_MAX_LEVEL_BY_RARITY[newRarity] ?? 20;
    const newLevel = Math.min(level, newMaxLv);
    const newMainVal = getArtifactMainStatValue(newRarity, currentMainStat, newLevel);
    onUpdate({
      slot,
      rarity: newRarity,
      level: newLevel,
      mainStat: currentMainStat,
      mainStatValue: newMainVal,
      substats,
      locked,
    });
  };

  const handleLevelChange = (newLevel: number) => {
    const clamped = Math.min(Math.max(0, newLevel), maxLevel);
    const newMainVal = getArtifactMainStatValue(rarity, currentMainStat, clamped);
    onUpdate({
      slot,
      rarity,
      level: clamped,
      mainStat: currentMainStat,
      mainStatValue: newMainVal,
      substats,
      locked,
    });
  };

  const handleMainStatChange = (newStat: string) => {
    const newMainVal = getArtifactMainStatValue(rarity, newStat, clampedLevel);
    onUpdate({
      slot,
      rarity,
      level: clampedLevel,
      mainStat: newStat,
      mainStatValue: newMainVal,
      substats,
      locked,
    });
  };

  const handleAddSubstat = (statName: string) => {
    if (substats.length >= 4 || substats.some((s) => s.stat === statName)) return;
    const initRollVal = getSubstatRollValue(statName, rarity, "mid");
    const newSubstats = [
      ...substats,
      { stat: statName, value: initRollVal, rolls: 1, rollHistory: ["mid" as SubstatTier] },
    ];
    onUpdate({
      slot,
      rarity,
      level: clampedLevel,
      mainStat: currentMainStat,
      mainStatValue: calculatedMainValue,
      substats: newSubstats,
      locked,
    });
  };

  const handleRemoveSubstat = (index: number) => {
    const newSubstats = substats.filter((_, i) => i !== index);
    onUpdate({
      slot,
      rarity,
      level: clampedLevel,
      mainStat: currentMainStat,
      mainStatValue: calculatedMainValue,
      substats: newSubstats,
      locked,
    });
  };

  const handleRollChange = (index: number, delta: number) => {
    const target = substats[index];
    if (!target) return;
    const newRolls = Math.max(1, Math.min(6, target.rolls + delta));
    const rollHistory: SubstatTier[] = Array(newRolls).fill("mid");
    const newVal = newRolls * getSubstatRollValue(target.stat, rarity, "mid");

    const newSubstats = [...substats];
    newSubstats[index] = { ...target, rolls: newRolls, rollHistory, value: Number(newVal.toFixed(1)) };
    onUpdate({
      slot,
      rarity,
      level: clampedLevel,
      mainStat: currentMainStat,
      mainStatValue: calculatedMainValue,
      substats: newSubstats,
      locked,
    });
  };

  const handleTierChange = (index: number, tier: SubstatTier) => {
    const target = substats[index];
    if (!target) return;
    const newVal = target.rolls * getSubstatRollValue(target.stat, rarity, tier);
    const newHistory = Array(target.rolls).fill(tier);

    const newSubstats = [...substats];
    newSubstats[index] = { ...target, rollHistory: newHistory, value: Number(newVal.toFixed(1)) };
    onUpdate({
      slot,
      rarity,
      level: clampedLevel,
      mainStat: currentMainStat,
      mainStatValue: calculatedMainValue,
      substats: newSubstats,
      locked,
    });
  };

  return (
    <>
      <div className="border border-theme-border bg-theme-bg-secondary/40 p-3 rounded-md flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PieceIcon piece={slot} size={18} />
            <span className="font-semibold text-xs capitalize text-theme-text">{slot}</span>
            <span className="text-[10px] text-amber-400 font-bold">{rarity}★</span>
            <span className="text-[10px] text-theme-text-muted">Lv.{clampedLevel}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUpdate({ slot, rarity, level: clampedLevel, mainStat: currentMainStat, mainStatValue: calculatedMainValue, substats, locked: !locked })}
              className={`text-xs px-2 py-0.5 border rounded cursor-pointer inline-flex items-center gap-1 font-medium transition ${
                locked ? "border-amber-400 text-amber-400 bg-amber-400/10" : "border-theme-border text-theme-text-muted hover:text-theme-text"
              }`}
              title={locked ? "Artifact Locked (Protected from Replacement)" : "Lock Artifact"}
              aria-label={locked ? "Artifact Locked" : "Artifact Unlocked"}
            >
              {locked ? (
                <>
                  <LockIcon className="w-3 h-3 text-amber-400" />
                  <span>Locked</span>
                </>
              ) : (
                <>
                  <UnlockIcon className="w-3 h-3 text-theme-text-muted" />
                  <span>Unlocked</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setOpenModal(true)}
              className="text-xs px-2 py-0.5 border border-genshin-accent text-genshin-accent bg-genshin-accent/10 hover:bg-genshin-accent/20 rounded cursor-pointer"
            >
              Edit
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs border-t border-theme-border/40 pt-1.5">
          <span className="text-theme-text-muted">{STAT_LABELS[currentMainStat] || currentMainStat}</span>
          <span className="font-bold" style={{ color: accent }}>
            +{calculatedMainValue}
            {currentMainStat.endsWith("Pct") || currentMainStat.startsWith("crit") || currentMainStat.startsWith("er") || currentMainStat.startsWith("dmgBonus") ? "%" : ""}
          </span>
        </div>

        {substats.length > 0 && (
          <div className="space-y-1 text-[11px]">
            {substats.map((sub, i) => (
              <div key={i} className="flex items-center justify-between text-theme-text-secondary">
                <span>{STAT_LABELS[sub.stat] || sub.stat} ({sub.rolls} rolls)</span>
                <span className="font-semibold text-theme-text">
                  +{sub.value}
                  {sub.stat.endsWith("Pct") || sub.stat.startsWith("crit") || sub.stat.startsWith("er") ? "%" : ""}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-[10px] text-theme-text-muted border-t border-theme-border/40 pt-1">
          <span>Set: {setName || "None"}</span>
          <span className="text-amber-400 font-semibold">CV: {critValue}</span>
        </div>
      </div>

      <PickerModal
        open={openModal}
        title={`Edit ${slot.toUpperCase()} Artifact (${rarity}★ Lv.${clampedLevel})`}
        accent={accent}
        onClose={() => setOpenModal(false)}
      >
        <div className="space-y-4">
          {/* Rarity & Level selection */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-theme-text-muted mb-1">Rarity (1★ - 5★)</label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleRarityChange(r)}
                    className={`flex-1 py-1 text-xs border rounded cursor-pointer ${
                      rarity === r ? "border-amber-400 bg-amber-400/20 text-amber-400 font-bold" : "border-theme-border text-theme-text-muted"
                    }`}
                  >
                    {r}★
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-theme-text-muted mb-1">Artifact Level (Max Lv.{maxLevel})</label>
              <input
                type="range"
                min={0}
                max={maxLevel}
                value={clampedLevel}
                onChange={(e) => handleLevelChange(parseInt(e.target.value))}
                className="w-full"
              />
              <div className="flex justify-between text-[10px] text-theme-text-muted">
                <span>Lv.0</span>
                <span className="font-bold text-genshin-accent">Lv.{clampedLevel}</span>
                <span>Lv.{maxLevel}</span>
              </div>
            </div>
          </div>

          {/* Main Stat Selector */}
          <div>
            <label className="block text-xs text-theme-text-muted mb-1">Main Stat</label>
            <select
              value={currentMainStat}
              onChange={(e) => handleMainStatChange(e.target.value)}
              className="w-full bg-theme-bg-secondary border border-theme-border px-3 py-1.5 text-xs text-theme-text outline-none rounded"
            >
              {validMainStats.map((st) => (
                <option key={st} value={st}>
                  {STAT_LABELS[st] || st}
                </option>
              ))}
            </select>
          </div>

          {/* Substats & Rolls */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-theme-text">Substats & Roll History</label>
              <span className="text-xs text-amber-400">CV: {critValue}</span>
            </div>

            <div className="space-y-2">
              {substats.map((sub, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 border border-theme-border p-2 rounded bg-theme-bg-secondary/30 text-xs">
                  <span className="w-28 truncate">{STAT_LABELS[sub.stat] || sub.stat}</span>

                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => handleRollChange(idx, -1)} className="px-1.5 py-0.5 border border-theme-border rounded">-</button>
                    <span className="w-5 text-center font-bold">{sub.rolls}</span>
                    <button type="button" onClick={() => handleRollChange(idx, 1)} className="px-1.5 py-0.5 border border-theme-border rounded">+</button>
                  </div>

                  <div className="flex gap-1 text-[10px]">
                    {(["low", "mid", "high"] as SubstatTier[]).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => handleTierChange(idx, tier)}
                        className={`px-1 py-0.5 border rounded capitalize ${
                          sub.rollHistory[0] === tier ? "border-genshin-accent text-genshin-accent font-bold" : "border-theme-border text-theme-text-muted"
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>

                  <span className="font-bold w-14 text-right">+{sub.value}</span>

                  <button type="button" onClick={() => handleRemoveSubstat(idx)} className="text-red-400 hover:text-red-300 ml-1">
                    <XIcon />
                  </button>
                </div>
              ))}
            </div>

            {substats.length < 4 && (
              <div className="mt-3">
                <label className="block text-[11px] text-theme-text-muted mb-1">Add Substat</label>
                <div className="flex flex-wrap gap-1">
                  {Object.keys(STAT_LABELS)
                    .filter((st) => st !== currentMainStat && !substats.some((s) => s.stat === st))
                    .slice(0, 8)
                    .map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleAddSubstat(st)}
                        className="text-[10px] px-2 py-1 border border-theme-border hover:border-genshin-accent rounded text-theme-text-muted hover:text-theme-text"
                      >
                        + {STAT_LABELS[st] || st}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </PickerModal>
    </>
  );
}
