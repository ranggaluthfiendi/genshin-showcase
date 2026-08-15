"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PickerModal } from "@/components/damage/PickerModal";
import type { PickerArtifact } from "@/components/damage/ArtifactPicker";
import {
  planArtifactSetApplication,
  ARTIFACT_SLOT_NAMES,
  getArtifactSlotIcon,
  formatArtifactSetName,
  type ArtifactPlanResult,
  type ArtifactSlotIndex,
} from "@/lib/artifact-builder";
import { findArtifactSet } from "@/lib/team";

export type ArtifactSetInfo = PickerArtifact;

export function ArtifactSetBuilderModal({
  open,
  onClose,
  currentPieces,
  onApplyPieces,
  artifacts,
  accent = "#f4cd68",
}: {
  open: boolean;
  onClose: () => void;
  currentPieces: string[];
  onApplyPieces: (newPieces: string[]) => void;
  artifacts: ArtifactSetInfo[];
  accent?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedSet, setSelectedSet] = useState<ArtifactSetInfo | null>(null);
  const [pendingPlan, setPendingPlan] = useState<ArtifactPlanResult | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const filtered = artifacts.filter(
    (a) => !query || a.name.toLowerCase().includes(query.toLowerCase())
  );

  const handleTriggerApply = (set: ArtifactSetInfo, targetCount: 2 | 4) => {
    const plan = planArtifactSetApplication(currentPieces, set.id, set.name, targetCount);
    if (plan.alreadySatisfied) {
      // Already has enough
      onClose();
      return;
    }
    if (plan.canReachWithoutReplacement) {
      // No conflicts: apply immediately
      onApplyPieces(plan.replacementPieces);
      onClose();
    } else {
      // Conflict exists: show conflict resolution dialog
      setSelectedSet(set);
      setPendingPlan(plan);
    }
  };

  const getSetDetails = (setId: string): { name: string; icon: string } => {
    if (!setId) return { name: "Empty", icon: "" };
    const apiSet = artifacts.find((a) => a.id === setId || a.id.toLowerCase() === setId.toLowerCase());
    if (apiSet) return { name: apiSet.name, icon: apiSet.icon };
    const hardcoded = findArtifactSet(setId);
    if (hardcoded) return { name: hardcoded.name, icon: hardcoded.icon };
    return { name: formatArtifactSetName(setId), icon: "" };
  };

  const conflictDialogElement = pendingPlan && selectedSet && mounted ? (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-dialog-title"
    >
      <div className="genshin-frame bg-theme-bg border-2 border-genshin-accent max-w-xl w-full p-4 sm:p-6 shadow-2xl rounded-lg space-y-4 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-theme-border pb-3">
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-genshin-accent block mb-0.5">
              Artifact Conflict Resolution
            </span>
            <h3 id="conflict-dialog-title" className="text-base sm:text-lg font-bold text-theme-text">
              Apply {pendingPlan.targetCount}pc {selectedSet.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setPendingPlan(null);
              setSelectedSet(null);
            }}
            className="text-theme-text-muted hover:text-theme-text p-1.5 rounded transition cursor-pointer"
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Loadout Status Summary */}
        <div className="bg-theme-bg-secondary/70 p-3 rounded text-xs space-y-2 border border-theme-border">
          <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="p-2 bg-theme-bg rounded border border-theme-border-light">
              <span className="text-[9px] text-theme-text-muted block truncate">{selectedSet.name}</span>
              <span className="font-bold text-genshin-accent text-sm">{pendingPlan.currentMatchingCount} pc</span>
            </div>
            <div className="p-2 bg-theme-bg rounded border border-theme-border-light">
              <span className="text-[9px] text-theme-text-muted block">Other Artifacts</span>
              <span className="font-bold text-theme-text text-sm">{pendingPlan.currentOtherCount} pc</span>
            </div>
            <div className="p-2 bg-theme-bg rounded border border-theme-border-light">
              <span className="text-[9px] text-theme-text-muted block">Empty Slots</span>
              <span className="font-bold text-theme-text text-sm">{pendingPlan.currentEmptyCount}</span>
            </div>
          </div>
          <p className="text-[10px] text-amber-300/90 pt-0.5 flex items-center gap-1.5">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-amber-400 shrink-0">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>
              Reaching <strong>{pendingPlan.targetCount}pc {selectedSet.name}</strong> requires replacing {pendingPlan.replacedSlotIndices.length} existing non-set artifact(s).
            </span>
          </p>
        </div>

        {/* Before & After Slot Comparison Table */}
        <div className="border border-theme-border rounded overflow-hidden">
          <div className="bg-theme-bg-secondary/90 px-3 py-1.5 border-b border-theme-border text-[9px] font-bold tracking-widest uppercase text-theme-text-muted flex justify-between">
            <span>Slot Comparison (5 Slots)</span>
            <span>Target Plan</span>
          </div>
          <div className="divide-y divide-theme-border-light text-xs bg-theme-bg/60">
            {ARTIFACT_SLOT_NAMES.map((slotName, idx) => {
              const slotIndex = idx as ArtifactSlotIndex;
              const currentId = currentPieces[slotIndex] ?? "";
              const afterId = pendingPlan.replacementPieces[slotIndex] ?? "";
              const currentInfo = getSetDetails(currentId);
              const afterInfo = getSetDetails(afterId);
              const isReplaced = pendingPlan.replacedSlotIndices.includes(slotIndex);
              const isMatching = currentId === selectedSet.id;
              const wasEmpty = !currentId;

              const currentIcon = currentId ? getArtifactSlotIcon(currentInfo.icon || currentId, slotIndex) : "";
              const afterIcon = afterId ? getArtifactSlotIcon(afterInfo.icon || afterId, slotIndex) : "";

              return (
                <div key={slotName} className="p-2.5 flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
                  {/* Slot Name */}
                  <div className="w-16 sm:w-20 shrink-0 flex items-center gap-1 text-[11px] font-semibold text-theme-text-secondary">
                    <span>{slotName}</span>
                  </div>

                  {/* Current Piece */}
                  <div className="flex-1 flex items-center gap-2 min-w-0">
                    {currentIcon ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={currentIcon} alt="" className="w-6 h-6 rounded object-cover shrink-0 bg-theme-bg-secondary" />
                    ) : (
                      <div className="w-6 h-6 rounded bg-theme-bg-secondary/60 flex items-center justify-center text-[10px] text-theme-text-muted shrink-0">
                        —
                      </div>
                    )}
                    <span className={`text-[11px] truncate ${currentId ? "text-theme-text" : "text-theme-text-muted"}`}>
                      {currentInfo.name}
                    </span>
                  </div>

                  {/* Arrow */}
                  <span className="text-theme-text-muted text-xs shrink-0">→</span>

                  {/* After Piece */}
                  <div className="flex-1 flex items-center gap-2 min-w-0">
                    {afterIcon ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={afterIcon} alt="" className="w-6 h-6 rounded object-cover shrink-0 bg-theme-bg-secondary" />
                    ) : (
                      <div className="w-6 h-6 rounded bg-theme-bg-secondary/60 flex items-center justify-center text-[10px] text-theme-text-muted shrink-0">
                        —
                      </div>
                    )}
                    <span className={`text-[11px] truncate font-medium ${afterId === selectedSet.id ? "text-genshin-accent" : "text-theme-text"}`}>
                      {afterInfo.name}
                    </span>
                  </div>

                  {/* Status Badge */}
                  <div className="w-24 shrink-0 text-right">
                    {isReplaced ? (
                      <span className="text-[9px] px-2 py-0.5 font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded">
                        Replaced
                      </span>
                    ) : isMatching ? (
                      <span className="text-[9px] px-2 py-0.5 font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded">
                        Preserved
                      </span>
                    ) : wasEmpty && afterId ? (
                      <span className="text-[9px] px-2 py-0.5 font-bold uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded">
                        Filled
                      </span>
                    ) : (
                      <span className="text-[9px] px-2 py-0.5 uppercase tracking-wider text-theme-text-muted">
                        Unchanged
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Options */}
        <div className="space-y-2.5 pt-2">
          {/* Option A: Keep Existing */}
          <button
            type="button"
            onClick={() => {
              onApplyPieces(pendingPlan.nonDestructivePieces);
              setPendingPlan(null);
              setSelectedSet(null);
              onClose();
            }}
            className="w-full text-left p-3 border-2 border-theme-border hover:border-genshin-gold bg-theme-bg-secondary/50 hover:bg-theme-bg-secondary rounded-lg transition cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs sm:text-sm text-genshin-gold group-hover:underline">
                Option A: Keep Existing Artifacts
              </span>
              <span className="text-[9px] px-2 py-0.5 bg-genshin-gold/20 text-genshin-gold font-bold rounded">
                Safe · No Overwrites
              </span>
            </div>
            <p className="text-[11px] text-theme-text-secondary mt-1">
              Fill {pendingPlan.nonDestructiveAddedCount} empty slot(s) to reach <span className="font-bold text-theme-text">{pendingPlan.nonDestructiveMatchingCount}pc {selectedSet.name}</span> without replacing any existing artifacts.
            </p>
          </button>

          {/* Option B: Replace Minimum Artifacts */}
          <button
            type="button"
            onClick={() => {
              onApplyPieces(pendingPlan.replacementPieces);
              setPendingPlan(null);
              setSelectedSet(null);
              onClose();
            }}
            className="w-full text-left p-3 border-2 border-genshin-accent bg-genshin-accent-soft/20 hover:bg-genshin-accent-soft/30 rounded-lg transition cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs sm:text-sm text-genshin-accent group-hover:underline">
                Option B: Replace {pendingPlan.replacedSlotIndices.length} Artifact(s) for Full {pendingPlan.targetCount}pc
              </span>
              <span className="text-[9px] px-2 py-0.5 bg-genshin-accent text-theme-bg font-bold rounded">
                Full {pendingPlan.targetCount}pc Target
              </span>
            </div>
            <p className="text-[11px] text-theme-text-secondary mt-1">
              Reach full <span className="font-bold text-theme-text">{pendingPlan.targetCount}pc {selectedSet.name}</span> by replacing {pendingPlan.replacedSlotIndices.map((i) => ARTIFACT_SLOT_NAMES[i]).join(", ")}.
            </p>
          </button>

          {/* Option C: Cancel */}
          <button
            type="button"
            onClick={() => {
              setPendingPlan(null);
              setSelectedSet(null);
            }}
            className="w-full py-2.5 text-center text-xs font-semibold text-theme-text-muted hover:text-theme-text border border-theme-border rounded-lg transition cursor-pointer hover:bg-theme-bg-secondary/40"
          >
            Cancel (No Changes)
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <PickerModal
        open={open && !pendingPlan}
        title="Artifact Set Builder (Apply 2pc / 4pc)"
        accent={accent}
        onClose={onClose}
        search={
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search artifact set to build..."
            className="w-full bg-transparent border border-theme-border px-3 py-2 text-sm text-theme-text outline-none focus:border-genshin-accent"
          />
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-theme-text-muted">
            Choose an artifact set to automatically equip across the 5 slots. Empty slots are filled first; existing matching pieces are preserved.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto pr-1">
            {filtered.map((a) => {
              const countInLoadout = currentPieces.filter((p) => p === a.id).length;
              return (
                <div
                  key={a.id}
                  className="border border-theme-border bg-theme-bg-secondary/40 p-3 rounded flex flex-col justify-between hover:border-theme-border-hover transition"
                >
                  <div className="flex items-start gap-2.5 mb-2.5">
                    {a.icon ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={getArtifactSlotIcon(a, 0)}
                        alt=""
                        className="w-10 h-10 rounded object-cover bg-theme-bg-secondary shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded bg-theme-bg-secondary flex items-center justify-center text-xs text-theme-text-muted shrink-0">
                        ★
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-xs text-theme-text truncate">{a.name}</span>
                        {countInLoadout > 0 && (
                          <span className="text-[9px] px-1.5 py-0.2 border border-genshin-accent/60 text-genshin-accent rounded shrink-0">
                            {countInLoadout} equipped
                          </span>
                        )}
                      </div>
                      <span className="text-[9px] text-theme-text-muted block mt-0.5">
                        {a.rarity}★ Set
                      </span>
                    </div>
                  </div>

                  <div className="text-[10px] text-theme-text-muted space-y-1 mb-3 bg-theme-bg-secondary/60 p-2 rounded">
                    <p className="line-clamp-2"><span className="text-genshin-gold font-medium">2pc:</span> {a.effect2Pc || "—"}</p>
                    <p className="line-clamp-2"><span className="text-genshin-accent font-medium">4pc:</span> {a.effect4Pc || "—"}</p>
                  </div>

                  <div className="flex items-center gap-2 mt-auto">
                    <button
                      type="button"
                      onClick={() => handleTriggerApply(a, 2)}
                      className="flex-1 py-1.5 text-center text-[10px] font-bold tracking-wider uppercase border border-genshin-gold/60 text-genshin-gold hover:bg-genshin-gold hover:text-theme-bg rounded transition cursor-pointer"
                    >
                      Apply 2pc
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTriggerApply(a, 4)}
                      className="flex-1 py-1.5 text-center text-[10px] font-bold tracking-wider uppercase bg-genshin-accent text-theme-bg hover:opacity-90 rounded transition cursor-pointer font-semibold"
                    >
                      Apply 4pc
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </PickerModal>

      {/* Render Conflict Resolution Modal directly to body */}
      {mounted && conflictDialogElement && createPortal(conflictDialogElement, document.body)}
    </>
  );
}
