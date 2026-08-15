"use client";

import { useState } from "react";
import type { AggregatedBuffs } from "@/lib/damage";
import { BUFF_FIELDS } from "@/lib/team";
import type { StatBreakdown } from "@/lib/models";
import { NumericInput } from "@/components/damage/NumericInput";
import { LockIcon } from "@/components/damage/ui";

export function CustomStatsEditor({
  value,
  onChange,
  charName,
  baseStats,
  statBreakdowns,
  accent = "#f4cd68",
}: {
  value: Partial<AggregatedBuffs>;
  onChange: (v: Partial<AggregatedBuffs>) => void;
  charName?: string;
  baseStats?: {
    charBaseHp: number;
    charBaseAtk: number;
    weaponBaseAtk: number;
    totalBaseAtk: number;
    charBaseDef: number;
    critRate: number;
    critDmg: number;
  };
  statBreakdowns?: Record<string, StatBreakdown>;
  accent?: string;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const bump = (key: keyof AggregatedBuffs, delta: number) => {
    const current = value[key] ?? 0;
    onChange({ ...value, [key]: Number((current + delta).toFixed(2)) });
  };

  const activeKeys = BUFF_FIELDS.map((f) => f.key).filter((k) => k in value);
  const availableKeys = BUFF_FIELDS.map((f) => f.key).filter((k) => !(k in value));

  return (
    <div className="space-y-4">
      {/* Read-Only Database Base Stats Inspector */}
      <div className="border border-theme-border bg-theme-bg-secondary/40 p-3.5 rounded-md">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold tracking-wider uppercase text-theme-text flex items-center gap-1.5">
            <LockIcon className="w-3.5 h-3.5 text-theme-text-muted" />
            <span>Character & Weapon Base Stats (Read-Only)</span>
          </span>
          {charName && (
            <button
              type="button"
              onClick={() => setShowBreakdown((v) => !v)}
              className="text-[10px] text-genshin-accent hover:underline cursor-pointer"
            >
              {showBreakdown ? "Hide Source Breakdown" : "Inspect Stat Provenance"}
            </button>
          )}
        </div>

        {charName && baseStats ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
            <div className="bg-theme-bg-secondary p-2.5 rounded border border-theme-border/50">
              <span className="text-[10px] text-theme-text-muted block">Char Base HP</span>
              <span className="font-bold text-theme-text">{baseStats.charBaseHp.toLocaleString()}</span>
              <span className="text-[9px] text-theme-text-muted block">(Level / Asc only)</span>
            </div>

            <div className="bg-theme-bg-secondary p-2.5 rounded border border-theme-border/50">
              <span className="text-[10px] text-theme-text-muted block">Char Base ATK</span>
              <span className="font-bold text-theme-text">{baseStats.charBaseAtk.toFixed(2)}</span>
              <span className="text-[9px] text-theme-text-muted block">(Level / Asc only)</span>
            </div>

            <div className="bg-theme-bg-secondary p-2.5 rounded border border-theme-border/50">
              <span className="text-[10px] text-theme-text-muted block">Weapon Base ATK</span>
              <span className="font-bold text-theme-text">{baseStats.weaponBaseAtk.toFixed(0)}</span>
              <span className="text-[9px] text-theme-text-muted block">(Weapon Lv/Rarity)</span>
            </div>

            <div className="bg-theme-bg-secondary p-2.5 rounded border border-theme-border/50">
              <span className="text-[10px] text-theme-text-muted block">Total Base ATK</span>
              <span className="font-bold text-genshin-gold">{baseStats.totalBaseAtk.toFixed(2)}</span>
              <span className="text-[9px] text-theme-text-muted block">(Char + Weapon Base)</span>
            </div>

            <div className="bg-theme-bg-secondary p-2.5 rounded border border-theme-border/50">
              <span className="text-[10px] text-theme-text-muted block">Char Base DEF</span>
              <span className="font-bold text-theme-text">{baseStats.charBaseDef.toFixed(2)}</span>
              <span className="text-[9px] text-theme-text-muted block">(Level / Asc only)</span>
            </div>
          </div>
        ) : (
          <div className="p-3 text-center text-xs text-theme-text-muted italic bg-theme-bg-secondary/30 rounded">
            No character selected. Base stats are derived strictly from character level and equipped weapon.
          </div>
        )}

        {showBreakdown && statBreakdowns && (
          <div className="mt-3.5 pt-3 border-t border-theme-border space-y-2 text-xs">
            <span className="font-semibold text-theme-text block">Stat Resolution Provenance</span>
            {Object.entries(statBreakdowns).map(([statKey, bd]) => (
              <div key={statKey} className="bg-theme-bg-secondary/60 p-2 rounded text-[11px]">
                <div className="flex justify-between font-bold text-theme-text mb-1">
                  <span className="uppercase">{statKey}</span>
                  <span style={{ color: accent }}>Total Resolved: {bd.final}</span>
                </div>
                <div className="space-y-0.5 text-theme-text-muted">
                  {bd.sources.map((src, i) => (
                    <div key={i} className="flex justify-between">
                      <span>• {src.name} <span className="text-[9px] opacity-70">({src.type})</span></span>
                      <span>+{src.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* User Custom Modifiers (Calculator-Level Tool) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-theme-text block">
              User Custom Modifiers & Debuffs
            </span>
            <span className="text-[10px] text-theme-text-muted">
              Calculator-only testing layer (does not alter character base stats).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className="text-[10px] px-2.5 py-1 bg-genshin-accent text-theme-bg font-bold rounded cursor-pointer hover:opacity-90 transition"
          >
            + Add Modifier
          </button>
        </div>

        {pickerOpen && (
          <div className="p-3 border border-theme-border bg-theme-bg-secondary/80 rounded mb-3">
            <span className="text-[10px] text-theme-text-muted uppercase block mb-2">
              Select stat to add user modifier or debuff
            </span>
            <div className="flex flex-wrap gap-1">
              {availableKeys.map((key) => {
                const f = BUFF_FIELDS.find((x) => x.key === key)!;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onChange({ ...value, [key]: 0 });
                      setPickerOpen(false);
                    }}
                    className="text-[10px] px-2 py-1 border border-theme-border hover:border-genshin-accent rounded text-theme-text-muted hover:text-theme-text cursor-pointer transition"
                  >
                    + {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeKeys.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeKeys.map((key) => {
              const f = BUFF_FIELDS.find((x) => x.key === key)!;
              const v = value[key] ?? 0;
              const isDebuff = v < 0;

              return (
                <div
                  key={key}
                  className={`flex items-center justify-between p-2 border rounded ${
                    isDebuff ? "border-red-500/40 bg-red-500/10" : "border-theme-border bg-theme-bg-secondary/40"
                  }`}
                >
                  <div>
                    <span className="text-xs font-medium text-theme-text block">{f.label}</span>
                    <span className="text-[9px] text-theme-text-muted">Source: User Modifier</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => bump(key, -5)}
                      className="px-2 py-0.5 text-xs border border-theme-border rounded cursor-pointer hover:border-genshin-accent"
                    >
                      -
                    </button>
                    <NumericInput
                      allowFloat
                      min={-100000}
                      max={100000}
                      value={v}
                      onChange={(val) => onChange({ ...value, [key]: val })}
                      className={`w-16 text-center text-xs font-bold bg-transparent outline-none ${
                        isDebuff ? "text-red-400" : "text-genshin-accent"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => bump(key, 5)}
                      className="px-2 py-0.5 text-xs border border-theme-border rounded cursor-pointer hover:border-genshin-accent"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = { ...value };
                        delete next[key];
                        onChange(next);
                      }}
                      className="text-xs text-theme-text-muted hover:text-red-400 ml-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-theme-text-muted italic">
            No user modifiers active. Base stats are derived exclusively from character level and equipped weapon. Equipment (artifacts, secondary stats), food, and party buffs are applied on top. Negative values operate as debuffs.
          </p>
        )}
      </div>
    </div>
  );
}