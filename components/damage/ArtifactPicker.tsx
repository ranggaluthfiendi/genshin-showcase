"use client";

import { useMemo, useState } from "react";
import { PickerModal } from "@/components/damage/PickerModal";
import { Chip, PieceIcon, XIcon } from "@/components/damage/ui";
import {
  getArtifactSlotIcon,
  formatArtifactSetName,
  type ArtifactSlotIndex,
} from "@/lib/artifact-builder";
import { findArtifactSet } from "@/lib/team";
import { getRarityTheme } from "@/lib/rarity";
import { useLanguage } from "@/components/LanguageProvider";

export type PickerArtifact = {
  id: string;
  name: string;
  rarity: number;
  icon: string;
  iconFlower?: string;
  iconPlume?: string;
  iconSands?: string;
  iconGoblet?: string;
  iconCirclet?: string;
  effect2Pc: string;
  effect4Pc: string;
};

export function ArtifactPicker({
  label,
  value,
  artifacts,
  onSelect,
  accent,
  allowClear,
  compact,
}: {
  label: string;
  value: string;
  artifacts: PickerArtifact[];
  onSelect: (id: string) => void;
  accent: string;
  allowClear?: boolean;
  /** Small single-line trigger (used for the 5 individual piece slots). */
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [rarityFilter, setRarityFilter] = useState(0);
  const [query, setQuery] = useState("");

  const slotIndex = useMemo(() => {
    const lower = label.toLowerCase();
    if (lower.includes("flower")) return 0 as ArtifactSlotIndex;
    if (lower.includes("plume")) return 1 as ArtifactSlotIndex;
    if (lower.includes("sands")) return 2 as ArtifactSlotIndex;
    if (lower.includes("goblet")) return 3 as ArtifactSlotIndex;
    if (lower.includes("circlet")) return 4 as ArtifactSlotIndex;
    return 0 as ArtifactSlotIndex;
  }, [label]);

  const selected = useMemo(() => {
    if (!value) return undefined;
    const direct = artifacts.find(
      (a) => a.id === value || a.id.toLowerCase() === value.toLowerCase() || a.name.toLowerCase() === value.toLowerCase()
    );
    if (direct) return direct;
    const hardcoded = findArtifactSet(value);
    if (hardcoded) {
      return {
        id: hardcoded.id,
        name: hardcoded.name,
        rarity: hardcoded.rarity,
        icon: hardcoded.icon,
        effect2Pc: hardcoded.set2pc.desc,
        effect4Pc: hardcoded.set4pc.desc,
      };
    }
    return {
      id: value,
      name: formatArtifactSetName(value),
      rarity: 5,
      icon: "",
      effect2Pc: "",
      effect4Pc: "",
    };
  }, [artifacts, value]);

  const selectedRarity = selected ? getRarityTheme(selected.rarity) : null;

  const rarities = useMemo(
    () => [...new Set(artifacts.map((a) => a.rarity))].sort((a, b) => b - a),
    [artifacts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return artifacts.filter(
      (a) =>
        (rarityFilter === 0 || a.rarity === rarityFilter) &&
        (!q || a.name.toLowerCase().includes(q))
    );
  }, [artifacts, rarityFilter, query]);

  const slotIcon = selected ? getArtifactSlotIcon(selected, slotIndex) : "";

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 w-full border border-theme-border bg-theme-bg-secondary/40 px-2.5 py-2 text-left transition hover:border-theme-border-hover cursor-pointer rounded"
        >
          <span className="flex items-center gap-1.5 text-theme-text-muted shrink-0 w-16">
            <PieceIcon piece={label} size={13} />
            <span className="text-[8px] tracking-widest uppercase">{label.slice(0, 4)}</span>
          </span>
          {selected && selectedRarity ? (
            <span className="flex items-center gap-1.5 min-w-0">
              {slotIcon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={slotIcon}
                  alt=""
                  className="w-5 h-5 rounded object-cover shrink-0 bg-theme-bg-secondary ring-1"
                  style={{ borderColor: selectedRarity.color }}
                  loading="lazy"
                />
              ) : (
                <div
                  className="w-5 h-5 rounded bg-theme-bg-secondary flex items-center justify-center text-[10px] text-theme-text-muted shrink-0 ring-1"
                  style={{ borderColor: selectedRarity.color }}
                >
                  ★
                </div>
              )}
              <span className="block text-[10px] font-medium truncate" style={{ color: selectedRarity.text }}>
                {selected.name}
              </span>
            </span>
          ) : (
            <span className="text-[10px] text-theme-text-muted">—</span>
          )}
          {value && allowClear && (
            <span
              role="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("");
              }}
              title="Clear this piece"
              className="ml-auto shrink-0 text-theme-text-muted hover:text-theme-text p-1 cursor-pointer"
            >
              <XIcon />
            </span>
          )}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="genshin-frame block w-full bg-theme-bg-secondary/50 p-4 text-left transition hover:shadow-[0_0_0_1px_var(--genshin-gold)] cursor-pointer"
        >
          <span className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[10px] md:text-[11px] tracking-[0.2em] uppercase text-theme-text-muted">
              {label}
            </span>
            <span className="text-[10px] text-theme-text-muted">▾</span>
          </span>
          {selected && selectedRarity ? (
            <span className="flex items-center gap-3">
              {slotIcon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={slotIcon}
                  alt=""
                  className="w-10 h-10 rounded-md object-cover shrink-0 bg-theme-bg-secondary ring-2 p-0.5"
                  style={{
                    borderColor: selectedRarity.color,
                    backgroundColor: selectedRarity.bg,
                  }}
                  loading="lazy"
                />
              ) : (
                <div
                  className="w-10 h-10 rounded-md bg-theme-bg-secondary ring-1 flex items-center justify-center text-xs shrink-0"
                  style={{ borderColor: selectedRarity.color, color: selectedRarity.color }}
                >
                  ★
                </div>
              )}
              <span className="min-w-0">
                <span className="block text-sm font-semibold truncate" style={{ color: selectedRarity.text }}>
                  {selected.name}
                </span>
                <span className="block text-[11px] text-theme-text-muted">
                  <span style={{ color: selectedRarity.color }}>{selectedRarity.name}</span> Set · {label}
                </span>
              </span>
            </span>
          ) : (
            <span className="block text-sm text-theme-text-muted">Select a set…</span>
          )}
        </button>
      )}

      <PickerModal
        open={open}
        title={`Select ${label}`}
        accent={accent}
        onClose={() => setOpen(false)}
        search={
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("common.search")}
            className="w-full bg-transparent border border-theme-border px-3 py-2 text-sm text-theme-text outline-none focus:border-genshin-accent rounded"
          />
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Chip active={rarityFilter === 0} onClick={() => setRarityFilter(0)}>
              All
            </Chip>
            {rarities.map((r) => {
              const rTheme = getRarityTheme(r);
              return (
                <Chip
                  key={r}
                  active={rarityFilter === r}
                  onClick={() => setRarityFilter(r)}
                >
                  <span style={{ color: rTheme.color }}>{rTheme.name}</span>
                </Chip>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto pr-1">
            {filtered.map((a) => {
              const active = a.id === value;
              const cardSlotIcon = getArtifactSlotIcon(a, slotIndex);
              const aRarity = getRarityTheme(a.rarity);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    onSelect(a.id);
                    setOpen(false);
                  }}
                  className={`flex items-start gap-3 p-3 border text-left transition cursor-pointer rounded ${
                    active
                      ? "border-genshin-accent bg-genshin-accent-soft/20 text-theme-text"
                      : "border-theme-border text-theme-text-secondary hover:text-theme-text hover:border-theme-border-hover hover:bg-theme-bg-secondary/40"
                  }`}
                  style={active ? { borderColor: aRarity.color, backgroundColor: aRarity.cardBg } : {}}
                >
                  {cardSlotIcon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cardSlotIcon}
                      alt=""
                      className="w-10 h-10 rounded object-cover bg-theme-bg-secondary shrink-0 ring-1"
                      style={{ borderColor: aRarity.color }}
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="w-10 h-10 rounded bg-theme-bg-secondary flex items-center justify-center text-xs shrink-0 ring-1"
                      style={{ borderColor: aRarity.color, color: aRarity.color }}
                    >
                      ★
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="block font-semibold text-xs text-theme-text truncate" style={{ color: active ? aRarity.text : undefined }}>
                      {a.name}
                    </span>
                    <span className="block text-[10px] text-theme-text-muted mb-1">
                      <span style={{ color: aRarity.color }}>{aRarity.name}</span> Set
                    </span>
                    {a.effect2Pc && (
                      <span className="block text-[9px] text-theme-text-muted line-clamp-1">
                        <strong className="text-genshin-gold">2pc:</strong> {a.effect2Pc}
                      </span>
                    )}
                    {a.effect4Pc && (
                      <span className="block text-[9px] text-theme-text-muted line-clamp-1">
                        <strong className="text-genshin-accent">4pc:</strong> {a.effect4Pc}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </PickerModal>
    </>
  );
}
