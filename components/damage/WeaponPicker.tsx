"use client";

import { useMemo, useState } from "react";
import { Chip, XIcon, SwordIcon } from "@/components/damage/ui";
import { PickerModal } from "@/components/damage/PickerModal";
import type { Effect } from "@/lib/effects";
import { getRarityTheme } from "@/lib/rarity";
import { useLanguage } from "@/components/LanguageProvider";

type PickerWeapon = {
  id: string;
  name: string;
  rarity: number;
  type: string;
  icon: string;
  baseAtk: number;
  statName?: string;
  statValue?: number;
};

const ENKA_FALLBACK = "https://enka.network/ui/";

function onIconError(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  const src = img.getAttribute("src") ?? "";
  if (src.includes("gi.yatta.moe") && !src.includes(ENKA_FALLBACK)) {
    const file = src.split("/").pop();
    img.src = file ? `${ENKA_FALLBACK}${file}` : src;
  }
}

function formatEffectValue(effect: Effect): string {
  const stat = effect.stat;
  const value = effect.value;
  const isPercent = effect.valueType === "percent";

  const statLabels: Record<string, string> = {
    atkFlat: "ATK", atkPct: "ATK",
    hpFlat: "HP", hpPct: "HP",
    defFlat: "DEF", defPct: "DEF",
    em: "EM", er: "ER",
    critRate: "CRIT Rate", critDmg: "CRIT DMG",
    dmgBonus: "DMG", dmgBonusPhys: "Physical DMG",
    dmgBonusPyro: "Pyro DMG", dmgBonusHydro: "Hydro DMG",
    dmgBonusCryo: "Cryo DMG", dmgBonusElectro: "Electro DMG",
    dmgBonusAnemo: "Anemo DMG", dmgBonusGeo: "Geo DMG",
    dmgBonusDendro: "Dendro DMG",
    resShred: "RES Shred", resShredPhys: "Physical RES Shred",
    defShred: "DEF Shred",
  };

  const label = statLabels[stat] ?? stat;
  const sign = effect.operation === "reduce_percent" || effect.operation === "reduce_flat" ? "−" : "+";
  return `${label} ${sign}${value}${isPercent ? "%" : ""}`;
}

function getEffectValueAtRefinement(effect: Effect, refinement: number): number {
  if (effect.scaling?.refinement) {
    return effect.scaling.refinement[refinement] ?? effect.value;
  }
  return effect.value;
}

function formatWeaponSecondaryStat(statName?: string, statValue?: number): string | null {
  if (!statName || statValue === undefined || statValue === null || statValue === 0) return null;
  const isPercent = !statName.toLowerCase().includes("mastery") && !statName.toLowerCase().includes("flat");
  return `${statName} ${statValue}${isPercent ? "%" : ""}`;
}

export function WeaponPicker({
  label,
  value,
  weapons,
  typeFilter,
  onSelect,
  accent,
  placeholder,
  allowClear,
  refinement,
  onRefinement,
  passiveName,
  passiveText,
  passiveCurrent,
  passiveLore,
  weaponEffects,
  onToggleEffect,
}: {
  label: string;
  value: string;
  weapons: PickerWeapon[];
  typeFilter?: string;
  onSelect: (id: string) => void;
  accent: string;
  placeholder: string;
  allowClear?: boolean;
  refinement?: number;
  onRefinement?: (r: number) => void;
  passiveName?: string;
  passiveText?: string;
  passiveCurrent?: string;
  passiveLore?: string;
  weaponEffects?: Effect[];
  onToggleEffect?: (effectId: string) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [rarityFilter, setRarityFilter] = useState(0);
  const [query, setQuery] = useState("");
  const [showDetails, setShowDetails] = useState(false);

  const selected = weapons.find((w) => w.id === value);
  const selectedRarity = selected ? getRarityTheme(selected.rarity) : null;
  const currentRefinement = refinement ?? 1;
  const hasEffects = Boolean(weaponEffects && weaponEffects.length > 0);
  const supportsRefinement =
    (selected?.rarity ?? 0) >= 3 &&
    Boolean(passiveName || passiveText || hasEffects);
  const secondaryDisplay = selected ? formatWeaponSecondaryStat(selected.statName, selected.statValue) : null;

  const rarities = useMemo(
    () =>
      [...new Set(weapons.map((w) => w.rarity))].sort((a, b) => b - a),
    [weapons]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return weapons
      .filter(
        (w) =>
          (!typeFilter || w.type === typeFilter) &&
          (rarityFilter === 0 || w.rarity === rarityFilter) &&
          (!q || w.name.toLowerCase().includes(q))
      )
      .sort(
        (a, b) =>
          b.rarity - a.rarity || b.baseAtk - a.baseAtk || a.name.localeCompare(b.name)
      );
  }, [weapons, typeFilter, rarityFilter, query]);

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") setOpen(true);
        }}
        className="genshin-frame block w-full bg-theme-bg-secondary/60 p-3.5 sm:p-4 text-left transition hover:shadow-[0_0_0_1px_var(--genshin-gold)] cursor-pointer rounded-xl border border-theme-border/70 min-w-0"
      >
        <span className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] md:text-[11px] tracking-[0.2em] uppercase text-theme-text-muted font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: accent }} />
            <span>{label}</span>
          </span>
          <span className="text-[10px] text-theme-text-muted font-semibold bg-theme-bg/60 px-1.5 py-0.5 rounded border border-theme-border/40 shrink-0">
            Select ▾
          </span>
        </span>
        {selected && selectedRarity ? (
          <>
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              {selected.icon ? (
                <img
                  src={selected.icon}
                  alt=""
                  onError={onIconError}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg object-cover shrink-0 bg-theme-bg-secondary ring-2 p-0.5 mt-0.5 sm:mt-0"
                  style={{
                    borderColor: selectedRarity.color,
                    backgroundColor: selectedRarity.bg,
                  }}
                  loading="lazy"
                />
              ) : (
                <span
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg flex items-center justify-center bg-theme-bg-secondary ring-1 shrink-0 mt-0.5 sm:mt-0"
                  style={{ borderColor: selectedRarity.color }}
                >
                  <SwordIcon />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  <span className="block text-sm sm:text-base font-bold text-theme-text break-words leading-tight" style={{ color: selectedRarity.text }}>
                    {selected.name}
                  </span>
                  <span
                    className="text-[9px] font-bold px-1.5 py-0.2 rounded border shrink-0"
                    style={{
                      color: selectedRarity.color,
                      borderColor: selectedRarity.border,
                      backgroundColor: selectedRarity.badgeBg,
                    }}
                  >
                    {selectedRarity.name}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs flex-wrap">
                  <span className="inline-flex items-center gap-1 bg-theme-bg/80 px-2 py-0.5 rounded border border-theme-border/60 font-semibold text-theme-text tabular-nums">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted">Base ATK</span>
                    <span>{selected.baseAtk}</span>
                  </span>
                  {secondaryDisplay ? (
                    <span className="inline-flex items-center gap-1 bg-theme-bg/80 px-2 py-0.5 rounded border border-genshin-teal/40 font-semibold text-genshin-teal tabular-nums">
                      <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">Secondary</span>
                      <span>{secondaryDisplay}</span>
                    </span>
                  ) : selected.statName ? (
                    <span className="inline-flex items-center gap-1 bg-theme-bg/80 px-2 py-0.5 rounded border border-genshin-teal/40 font-semibold text-genshin-teal">
                      <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">Secondary</span>
                      <span>{selected.statName}</span>
                    </span>
                  ) : null}
                  {!supportsRefinement && selected.rarity <= 2 && (
                    <span className="text-[10px] text-theme-text-muted italic">
                      No Refinement
                    </span>
                  )}
                </div>
              </div>
            </div>

            {supportsRefinement && refinement !== undefined && onRefinement && (
              <div className="mt-3 flex items-center gap-2 pt-2.5 border-t border-theme-border/50 flex-wrap">
                <span className="text-[9px] uppercase tracking-widest text-theme-text-muted font-bold">
                  {t("common.refinement")}:
                </span>
                <div
                  className="flex gap-1"
                  onClick={(e) => e.stopPropagation()}
                  title="Weapon refinement — R1..R5 (scales the passive)"
                >
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRefinement(r);
                      }}
                      aria-label={`Refinement ${r}`}
                      className={`min-w-[26px] h-6 px-1.5 flex items-center justify-center text-[10px] font-black tracking-wider uppercase border transition cursor-pointer rounded ${
                        (refinement ?? 1) === r
                          ? "border-genshin-accent text-genshin-accent bg-genshin-accent-soft/30 shadow-sm"
                          : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover bg-theme-bg/60"
                      }`}
                    >
                      R{r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Parsed weapon effects with toggle & collapsible lore/details */}
            {hasEffects && (
              <div
                className="mt-2.5 block border border-theme-border-light/70 bg-theme-bg-secondary/50 p-2.5 rounded-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[9px] font-bold tracking-[0.2em] uppercase flex items-center gap-1.5" style={{ color: accent }}>
                    <span>✦</span>
                    <span className="truncate">{passiveName ?? "Weapon Passive"}</span>
                  </span>
                  {supportsRefinement && (
                    <span className="text-[9px] font-bold tracking-widest uppercase text-genshin-accent bg-genshin-accent/10 px-1.5 py-0.2 rounded border border-genshin-accent/30">
                      R{currentRefinement}
                    </span>
                  )}
                </div>

                {/* Compact effect rows as primary visible UI */}
                <div className="space-y-1.5">
                  {weaponEffects!.map((effect) => {
                    const valueAtRef = getEffectValueAtRefinement(effect, currentRefinement);
                    const displayEffect = { ...effect, value: valueAtRef };
                    return (
                      <label
                        key={effect.id}
                        className="flex items-center gap-2 px-2.5 py-1.5 border border-theme-border/60 bg-theme-bg/60 cursor-pointer transition-colors hover:border-theme-border-hover rounded-md"
                      >
                        <input
                          type="checkbox"
                          checked={effect.enabled}
                          onChange={() => onToggleEffect?.(effect.id)}
                          className="shrink-0 accent-[var(--genshin-gold)] cursor-pointer"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] font-bold" style={{ color: effect.enabled ? accent : "var(--theme-text-muted)" }}>
                            {formatEffectValue(displayEffect)}
                          </span>
                          <span className="block text-[9px] text-theme-text-muted truncate">
                            Target: {effect.targetType}
                            {effect.condition?.description && ` · ${effect.condition.description}`}
                          </span>
                        </span>
                        <span className={`shrink-0 text-[8px] font-black px-1.5 py-0.5 rounded tracking-widest uppercase border ${
                          effect.enabled
                            ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                            : "text-theme-text-muted bg-theme-bg border-theme-border"
                        }`}>
                          {effect.enabled ? "ON" : "OFF"}
                        </span>
                      </label>
                    );
                  })}
                </div>

                {/* Collapsible passive description & lore toggle */}
                {(passiveText || passiveLore) && (
                  <div className="mt-2 pt-1.5 border-t border-theme-border-light/40">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowDetails((prev) => !prev);
                      }}
                      className="text-[9px] text-theme-text-muted hover:text-theme-text font-semibold flex items-center gap-1 transition cursor-pointer"
                    >
                      <span>{showDetails ? "▾ Hide details" : "▸ Show passive details"}</span>
                    </button>
                    {showDetails && (
                      <div className="mt-1.5 space-y-1.5 animate-fade-in text-[10px] text-theme-text-secondary leading-relaxed bg-theme-bg/60 p-2 rounded border border-theme-border-light/40">
                        {passiveText && (
                          <p className="whitespace-normal">{passiveText}</p>
                        )}
                        {passiveLore && (
                          <p className="text-[9px] text-theme-text-muted italic border-t border-theme-border-light/40 pt-1">
                            “{passiveLore}”
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Fallback: passive name/text but no parsed effects */}
            {!hasEffects && (passiveName || passiveText) && (
              <div
                className="mt-2.5 block border border-theme-border-light/70 bg-theme-bg-secondary/50 p-2.5 rounded-lg"
                onClick={(e) => e.stopPropagation()}
                title="Weapon passive"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-[9px] font-bold tracking-[0.2em] uppercase truncate" style={{ color: accent }}>
                    ✦ {passiveName ?? "Weapon Passive"}
                  </span>
                  {passiveCurrent && (
                    <span className="shrink-0 text-[9px] font-bold tracking-widest uppercase text-genshin-accent">
                      {passiveCurrent}
                    </span>
                  )}
                </div>
                {passiveText && (
                  <div className="mt-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowDetails((prev) => !prev);
                      }}
                      className="text-[9px] text-theme-text-muted hover:text-theme-text font-semibold flex items-center gap-1 transition cursor-pointer mb-1"
                    >
                      <span>{showDetails ? "▾ Hide details" : "▸ Show passive details"}</span>
                    </button>
                    {showDetails && (
                      <p className="text-[10px] text-theme-text-secondary leading-relaxed whitespace-normal bg-theme-bg/60 p-2 rounded border border-theme-border-light/40 animate-fade-in">
                        {passiveText}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* No passive data at all */}
            {!hasEffects && !passiveName && !passiveText && selected && (
              <div
                className="mt-2.5 block border border-theme-border-light/70 bg-theme-bg-secondary/50 p-2 rounded-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="block text-[9px] text-theme-text-muted italic">
                  No passive effect on this weapon.
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center gap-3 py-1">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg border border-dashed border-theme-border flex items-center justify-center text-theme-text-muted">
              <SwordIcon className="w-5 h-5 text-theme-text-muted/60" />
            </div>
            <span className="block text-xs sm:text-sm text-theme-text-muted italic">{placeholder}</span>
          </div>
        )}
      </div>

      <PickerModal
        open={open}
        title={label}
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
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] tracking-[0.2em] uppercase text-theme-text-muted mr-1">
              Rarity
            </span>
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
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {filtered.map((w) => {
            const rTheme = getRarityTheme(w.rarity);
            const isSel = w.id === value;
            return (
              <button
                key={w.id}
                onClick={() => {
                  onSelect(w.id);
                  setOpen(false);
                }}
                title={`${w.name} · ${rTheme.name} · ${w.baseAtk} ATK${
                  w.statName ? ` · ${w.statName}` : ""
                }`}
                className={`flex items-center gap-2.5 border px-2.5 py-2 text-left transition cursor-pointer rounded ${
                  isSel
                    ? "border-genshin-accent bg-genshin-accent-soft/25 text-theme-text"
                    : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover hover:bg-theme-bg-secondary/30"
                }`}
                style={isSel ? { borderColor: rTheme.color, backgroundColor: rTheme.cardBg } : {}}
              >
                {w.icon ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={w.icon}
                    alt=""
                    onError={onIconError}
                    className="w-9 h-9 rounded-md object-cover shrink-0 bg-theme-bg-secondary ring-1"
                    style={{ borderColor: rTheme.color }}
                    loading="lazy"
                  />
                ) : (
                  <span className="w-9 h-9 rounded-md flex items-center justify-center bg-theme-bg-secondary shrink-0">
                    <SwordIcon />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold break-words leading-snug" style={{ color: isSel ? rTheme.text : undefined }}>
                    {w.name}
                  </span>
                  <span className="block text-[9px] text-theme-text-muted mt-0.5">
                    <span style={{ color: rTheme.color }} className="font-bold">{rTheme.name}</span> · {w.baseAtk} Base ATK
                    {w.statName && (
                      <span className="text-genshin-teal font-medium ml-1">
                        · {formatWeaponSecondaryStat(w.statName, w.statValue) || w.statName}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
          {allowClear && (
            <button
              onClick={() => {
                onSelect("");
                setOpen(false);
              }}
              className="flex items-center justify-center gap-2 border border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover px-2.5 py-2 text-[10px] tracking-widest uppercase cursor-pointer rounded"
            >
              <XIcon /> {t("common.clear")}
            </button>
          )}
        </div>
        {filtered.length === 0 && (
          <p className="text-sm text-theme-text-muted mt-2">{t("common.noData")}</p>
        )}
      </PickerModal>
    </>
  );
}
