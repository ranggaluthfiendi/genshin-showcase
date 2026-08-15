"use client";

import { useState } from "react";
import { ArtifactPicker } from "@/components/damage/ArtifactPicker";
import { ArtifactSetBuilderModal, type ArtifactSetInfo } from "@/components/damage/ArtifactSetBuilderModal";
import { getArtifactSlotIcon, formatArtifactSetName } from "@/lib/artifact-builder";
import { findArtifactSet } from "@/lib/team";
import { SparklesIcon } from "@/components/damage/ui";

const PIECE_LABELS = ["Flower", "Plume", "Sands", "Goblet", "Circlet"];

export function ArtifactLoadoutSection({
  title = "Artifact Pieces (5)",
  pieces,
  onChangePieces,
  artifacts,
  accent = "#f4cd68",
}: {
  title?: string;
  pieces: string[];
  onChangePieces: (newPieces: string[]) => void;
  artifacts: ArtifactSetInfo[];
  accent?: string;
}) {
  const [builderOpen, setBuilderOpen] = useState(false);

  const safePieces = [
    pieces[0] ?? "",
    pieces[1] ?? "",
    pieces[2] ?? "",
    pieces[3] ?? "",
    pieces[4] ?? "",
  ];

  const handleSelectPiece = (index: number, setId: string) => {
    const next = [...safePieces];
    next[index] = setId;
    onChangePieces(next);
  };

  const handleClearAll = () => {
    onChangePieces(["", "", "", "", ""]);
  };

  // Calculate active set counts
  const counts: Record<string, number> = {};
  for (const s of safePieces) {
    if (s) counts[s] = (counts[s] ?? 0) + 1;
  }
  const activeSets = Object.entries(counts).filter(([, n]) => n >= 2);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[10px] md:text-[11px] tracking-[0.2em] uppercase text-theme-text-secondary">
          {title}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBuilderOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[9px] tracking-widest uppercase font-bold bg-genshin-accent text-theme-bg rounded hover:opacity-90 transition cursor-pointer"
            aria-label="Apply 2-piece or 4-piece artifact set"
          >
            <SparklesIcon className="w-3 h-3" />
            <span>Apply 2pc / 4pc Set</span>
          </button>
          {safePieces.some((p) => p) && (
            <button
              type="button"
              onClick={handleClearAll}
              className="px-2 py-0.5 text-[9px] tracking-widest uppercase border border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover transition cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <p className="text-[10px] text-theme-text-muted mb-2.5">
        Equip 5 slots freely or use the Set Builder to auto-assign 2pc/4pc without destroying custom off-pieces.
      </p>

      <div className="space-y-1.5">
        {PIECE_LABELS.map((label, i) => (
          <ArtifactPicker
            key={label}
            label={label}
            compact
            value={safePieces[i]}
            artifacts={artifacts}
            onSelect={(id) => handleSelectPiece(i, id)}
            accent={accent}
            allowClear
          />
        ))}
      </div>

      {activeSets.length > 0 && (
        <div className="mt-2.5 p-2.5 bg-theme-bg-secondary/40 border border-theme-border rounded text-[10px] text-theme-text-secondary leading-relaxed space-y-1">
          <span className="font-semibold text-theme-text uppercase tracking-wider block text-[9px] mb-1">
            Active Artifact Set Bonuses:
          </span>
          {activeSets.map(([setId, n]) => {
            const set =
              artifacts.find((a) => a.id === setId || a.id.toLowerCase() === setId.toLowerCase()) ||
              findArtifactSet(setId);
            const setName = set?.name ?? formatArtifactSetName(setId);
            const setIcon = set ? getArtifactSlotIcon(set, 0) : "";

            return (
              <div key={setId} className="flex items-center justify-between gap-2 py-0.5">
                <span className="flex items-center gap-1.5 font-medium text-genshin-accent">
                  {setIcon && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={setIcon}
                      alt=""
                      className="w-4 h-4 rounded object-cover shrink-0 bg-theme-bg-secondary"
                      loading="lazy"
                    />
                  )}
                  <span>{setName}</span>
                </span>
                <span className="text-genshin-gold font-bold">
                  {n >= 4 ? "4-Piece Set Effect" : "2-Piece Set Effect"} ({n} pcs)
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Set Builder & Conflict Resolution Modal */}
      <ArtifactSetBuilderModal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        currentPieces={safePieces}
        onApplyPieces={onChangePieces}
        artifacts={artifacts}
        accent={accent}
      />
    </div>
  );
}
