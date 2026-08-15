"use client";

import React, { type ReactNode } from "react";
import { ChartBarIcon } from "@/components/damage/ui";

/* ---- Stat field definitions (shared between DPS and Support) ---- */

type StatField = { key: string; label: string; unit?: string };
type StatGroup = { group: string; fields: StatField[] };

export const CHARACTER_STAT_GROUPS: StatGroup[] = [
  {
    group: "Basic Attributes",
    fields: [
      { key: "hp", label: "Max HP" },
      { key: "atk", label: "ATK" },
      { key: "def", label: "DEF" },
      { key: "em", label: "Elemental Mastery" },
    ],
  },
  {
    group: "Advanced Stats",
    fields: [
      { key: "critRate", label: "CRIT Rate", unit: "%" },
      { key: "critDmg", label: "CRIT DMG", unit: "%" },
      { key: "er", label: "Energy Recharge", unit: "%" },
      { key: "healingBonus", label: "Healing Bonus", unit: "%" },
      { key: "shieldStrength", label: "Shield Strength", unit: "%" },
    ],
  },
  {
    group: "Elemental DMG Bonus",
    fields: [
      { key: "dmgBonusPyro", label: "Pyro DMG", unit: "%" },
      { key: "dmgBonusHydro", label: "Hydro DMG", unit: "%" },
      { key: "dmgBonusCryo", label: "Cryo DMG", unit: "%" },
      { key: "dmgBonusElectro", label: "Electro DMG", unit: "%" },
      { key: "dmgBonusAnemo", label: "Anemo DMG", unit: "%" },
      { key: "dmgBonusGeo", label: "Geo DMG", unit: "%" },
      { key: "dmgBonusDendro", label: "Dendro DMG", unit: "%" },
      { key: "dmgBonusPhys", label: "Physical DMG", unit: "%" },
      { key: "dmgBonus", label: "All DMG Bonus", unit: "%" },
    ],
  },
  {
    group: "Debuff & Shred",
    fields: [
      { key: "resShred", label: "Enemy RES Shred", unit: "%" },
      { key: "resShredPhys", label: "Enemy Phys RES Shred", unit: "%" },
      { key: "defShred", label: "Enemy DEF Shred", unit: "%" },
    ],
  },
];

/* ---- Simple icon placeholders (matching ShowcaseTab's icons) ---- */

function SwordIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
      <path d="M2 14l4-4m0 0l6-6m-6 6l-2-2m2 2l2 2M12 4l-2-2m2 2l1.5-1.5M12 4l-1.5 1.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
      <path d="M8 1.5L2 4v4c0 3.5 2.5 5.5 6 7 3.5-1.5 6-3.5 6-7V4L8 1.5z" stroke="currentColor" strokeWidth="1.2" fill="none" />
    </svg>
  );
}

function FlameIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
      <path d="M8 1c1 2 4 4 4 7a4 4 0 01-8 0c0-3 3-5 4-7z" stroke="currentColor" strokeWidth="1" fill="none" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
      <path d="M9 1L4 9h4l-1 6 5-8H8l1-6z" stroke="currentColor" strokeWidth="1" fill="none" />
    </svg>
  );
}

function CrosshairIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
      <circle cx="8" cy="8" r="4" stroke="currentColor" strokeWidth="1.2" fill="none" />
      <path d="M8 2v3m0 6v3M2 8h3m6 0h3" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

const STAT_ICONS: Record<string, ReactNode> = {
  atk: <SwordIcon />, hp: <FlameIcon />, def: <ShieldIcon />, em: <FlameIcon />,
  er: <BoltIcon />, critRate: <CrosshairIcon />, critDmg: <CrosshairIcon />,
  dmgBonus: <FlameIcon />, dmgBonusPhys: <FlameIcon />,
  dmgBonusPyro: <FlameIcon />, dmgBonusHydro: <FlameIcon />,
  dmgBonusCryo: <FlameIcon />, dmgBonusElectro: <FlameIcon />,
  dmgBonusAnemo: <FlameIcon />, dmgBonusGeo: <FlameIcon />,
  dmgBonusDendro: <FlameIcon />, resShred: <ShieldIcon />,
  resShredPhys: <ShieldIcon />, defShred: <ShieldIcon />,
  healingBonus: <FlameIcon />, shieldStrength: <ShieldIcon />,
};

/* ---- One editable stat row ---- */

function StatInputRow({
  icon,
  label,
  value,
  onChange,
  unit,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit?: string;
}) {
  return (
    <div className="flex items-center gap-2 px-2.5 py-1.5 border border-theme-border bg-theme-bg-secondary/40 hover:border-theme-border-hover transition">
      <span className="shrink-0 text-theme-text-muted">{icon}</span>
      <span className="shrink-0 text-[9px] tracking-widest uppercase min-w-0 truncate text-theme-text-muted">
        {label}
      </span>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="ml-auto w-16 min-w-0 bg-transparent text-right text-sm font-bold tabular-nums outline-none text-theme-text"
      />
      {unit && <span className="shrink-0 text-[9px] text-theme-text-muted w-4 text-right">{unit}</span>}
    </div>
  );
}

/* ---- Main editor component ---- */

export interface CharacterStatEditorProps {
  /** Current raw stat values (user-editable strings) */
  statRaws: Record<string, string>;
  /** Called when a stat value changes */
  onChange: (key: string, value: string) => void;
  /** Optional resolved stats for default display values */
  resolvedStats?: Record<string, number>;
  /** Character name (for header) */
  charName?: string;
  /** Accent color */
  accent?: string;
  /** Compact mode — fewer groups shown by default */
  compact?: boolean;
  /** Active scaling stat for damage (atk, def, hp, em) */
  scaleStat?: "atk" | "def" | "hp" | "em";
  /** Handler to change scaling stat */
  onScaleStat?: (stat: "atk" | "def" | "hp" | "em") => void;
  /** Optional base stats (White numbers: Char Base + Weapon Base) */
  baseStats?: { hp?: number; atk?: number; def?: number; em?: number; critRate?: number; critDmg?: number; er?: number };
  /** Optional active combat buffs (Gold numbers) */
  buffStats?: Record<string, number>;
  /** Explicit column count override (e.g. 2 for support cards) */
  columns?: 2 | 3 | 4;
}

/**
 * Shared character stat editor used by both DPS and Support.
 * Displays all stat groups with explicit Genshin-authentic breakdown:
 * Base Stat (White) + Build/Artifact Stat (Green) + Buffs (Gold) = Combat Total.
 */
export function CharacterStatEditor({
  statRaws,
  onChange,
  resolvedStats,
  charName,
  accent,
  compact,
  scaleStat,
  onScaleStat,
  baseStats,
  buffStats,
  columns,
}: CharacterStatEditorProps) {
  const groups = compact
    ? CHARACTER_STAT_GROUPS.slice(0, 2)
    : CHARACTER_STAT_GROUPS;

  const gridClass =
    columns === 2
      ? "grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5"
      : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2 sm:gap-2.5";

  return (
    <div className="genshin-frame block bg-theme-bg-secondary/60 p-3.5 sm:p-4 rounded-xl border border-theme-border/70 min-w-0">
      <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
        <span
          className="text-[10px] sm:text-[11px] tracking-[0.2em] uppercase font-bold flex items-center gap-1.5"
          style={{ color: accent ?? "var(--genshin-gold)" }}
        >
          <ChartBarIcon className="w-3.5 h-3.5" />
          <span>{charName ? `${charName}'s Stats` : "Character Stats"}</span>
        </span>
        {onScaleStat && (
          <span className="text-[9px] text-theme-text-muted bg-theme-bg/60 px-2 py-0.5 rounded border border-theme-border/40 font-medium">
            Tap card to set scaling stat
          </span>
        )}
      </div>
      <p className="text-[10px] text-theme-text-muted mb-3 flex items-center gap-1.5 flex-wrap">
        <span>Stat Breakdown:</span>
        <span className="inline-flex items-center gap-1 bg-theme-bg/80 px-1.5 py-0.5 rounded border border-theme-border/40 text-[9px]">
          <span className="text-theme-text font-bold">Base</span>
          <span className="text-theme-text-muted">+</span>
          <span className="text-emerald-400 font-bold">Build</span>
          <span className="text-theme-text-muted">+</span>
          <span className="text-genshin-gold font-bold">Buffs</span>
        </span>
      </p>

      {groups.map((g) => (
        <div key={g.group} className="mb-4 last:mb-0">
          <span className="block text-[10px] tracking-[0.2em] uppercase font-bold text-theme-text-muted mb-2 flex items-center gap-1.5">
            <span className="w-1 h-1 rounded-full bg-theme-border-hover" />
            {g.group}
          </span>
          <div className={gridClass}>
            {g.fields.map((f) => {
              const isScaleKey = f.key === "atk" || f.key === "def" || f.key === "hp" || f.key === "em";
              const isScale = scaleStat === f.key;
              const currentVal = statRaws[f.key];
              const resolvedVal = resolvedStats ? resolvedStats[f.key] ?? 0 : 0;
              const displayVal =
                currentVal !== undefined && currentVal !== ""
                  ? currentVal
                  : resolvedStats
                    ? resolvedVal.toString()
                    : charName
                      ? "0"
                      : "";

              const numTotal = parseFloat(displayVal) || resolvedVal;
              const baseNum = baseStats?.[f.key as keyof typeof baseStats] ?? (f.key === "critRate" ? 5 : f.key === "critDmg" ? 50 : f.key === "er" ? 100 : 0);
              const bonusNum = Math.max(0, numTotal - baseNum);
              const buffNum = buffStats?.[f.key] ?? 0;
              const hasBreakdown = baseNum > 0 || (bonusNum > 0 && (f.key === "atk" || f.key === "hp" || f.key === "def" || f.key === "em" || f.key === "critRate" || f.key === "critDmg"));

              return (
                <div
                  key={f.key}
                  onClick={isScaleKey && onScaleStat ? () => onScaleStat(f.key as "atk" | "def" | "hp" | "em") : undefined}
                  className={`p-2.5 border rounded-lg bg-theme-bg-secondary/70 min-w-0 transition-colors flex flex-col justify-between gap-1.5 ${
                    isScaleKey && onScaleStat ? "cursor-pointer" : ""
                  } ${
                    isScale
                      ? "border-genshin-gold bg-genshin-gold/10 shadow-sm ring-1 ring-genshin-gold/40"
                      : "border-theme-border hover:border-theme-border-hover hover:bg-theme-bg-secondary/90"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span
                        className="shrink-0 text-theme-text-muted"
                        style={isScale ? { color: "var(--genshin-gold)" } : undefined}
                      >
                        {STAT_ICONS[f.key] ?? <FlameIcon />}
                      </span>
                      <span
                        className="text-[10px] tracking-wider uppercase min-w-0 break-words leading-tight font-bold"
                        style={isScale ? { color: "var(--genshin-gold)" } : { color: "var(--theme-text-secondary)" }}
                        title={f.label}
                      >
                        {isScale ? "★ " : ""}{f.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={displayVal}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onChange(f.key, e.target.value)}
                        aria-label={f.label}
                        className="w-16 sm:w-20 px-1.5 py-0.5 rounded bg-theme-bg/90 border border-theme-border focus:border-genshin-gold text-right text-xs sm:text-sm font-bold tabular-nums outline-none text-theme-text transition shadow-inner"
                        style={isScale ? { color: "var(--genshin-gold)", borderColor: "var(--genshin-gold)" } : undefined}
                        placeholder="0"
                      />
                      {f.unit && (
                        <span className="text-[10px] text-theme-text-muted w-3.5 text-right shrink-0 font-bold">
                          {f.unit}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* White + Green + Gold Formula Preview with safe wrapping */}
                  <div className="flex items-center justify-between text-[9px] pt-1.5 border-t border-theme-border-light/40 font-medium min-h-[18px] min-w-0 gap-1">
                    {hasBreakdown ? (
                      <>
                        <div className="flex items-center gap-1 truncate min-w-0">
                          <span className="text-theme-text font-bold" title="Base Character + Weapon Base">
                            {Math.round(baseNum).toLocaleString()}{f.unit ?? ""}
                          </span>
                          <span className="text-emerald-400 font-bold" title="Artifacts & Build Bonus">
                            +{f.unit ? bonusNum.toFixed(1) : Math.round(bonusNum).toLocaleString()}{f.unit ?? ""}
                          </span>
                          {buffNum > 0 && (
                            <span className="text-genshin-gold font-bold" title="Active Party Buffs">
                              +{f.unit ? buffNum.toFixed(1) : Math.round(buffNum).toLocaleString()}{f.unit ?? ""}
                            </span>
                          )}
                        </div>
                        <span className="text-theme-text-muted font-bold shrink-0 ml-auto">
                          = {f.unit ? (numTotal + buffNum).toFixed(1) : Math.round(numTotal + buffNum).toLocaleString()}{f.unit ?? ""}
                        </span>
                      </>
                    ) : (
                      <span className="text-theme-text-muted text-[9px] truncate">
                        Total: <strong className="text-theme-text">{f.unit ? (numTotal + buffNum).toFixed(1) : Math.round(numTotal + buffNum).toLocaleString()}{f.unit ?? ""}</strong>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

