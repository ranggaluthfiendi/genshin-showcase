"use client";

import React, { useMemo } from "react";
import {
  getValidAscension,
  getMaxLevelForAscension,
  getBaseTalentLevelCap,
  clampBaseTalentLevel,
} from "@/lib/stat-engine";
import { useLanguage } from "@/components/LanguageProvider";

import { NumericInput } from "@/components/damage/NumericInput";
import { SparklesIcon, CrownIcon } from "@/components/damage/ui";

interface CharacterProgressionEditorProps {
  charName: string;
  level: number;
  ascension: number;
  onLevelChange: (level: number, ascension: number) => void;
  onAscensionChange: (ascension: number) => void;
  talentLevels?: { na: number; skill: number; burst: number };
  onTalentLevelsChange?: (levels: { na: number; skill: number; burst: number }) => void;
  cons?: boolean[];
  onConsChange?: (cons: boolean[]) => void;
  accent?: string;
  className?: string;
}

const LEVEL_PRESETS = [
  { label: "100 (MSF)", lv: 100, asc: 6 },
  { label: "95 (MSF)", lv: 95, asc: 6 },
  { label: "90 (A6)", lv: 90, asc: 6 },
  { label: "80+ (A6)", lv: 80, asc: 6 },
  { label: "80 (A5)", lv: 80, asc: 5 },
  { label: "70+ (A5)", lv: 70, asc: 5 },
  { label: "70 (A4)", lv: 70, asc: 4 },
  { label: "1 (A0)", lv: 1, asc: 0 },
];

export function CharacterProgressionEditor({
  charName,
  level = 90,
  ascension = 6,
  onLevelChange,
  onAscensionChange,
  talentLevels = { na: 10, skill: 10, burst: 10 },
  onTalentLevelsChange,
  cons = [false, false, false, false, false, false],
  onConsChange,
  accent = "var(--genshin-gold)",
  className = "",
}: CharacterProgressionEditorProps) {
  const { t } = useLanguage();

  const validAsc = useMemo(() => getValidAscension(level, ascension), [level, ascension]);
  const talentCap = useMemo(() => getBaseTalentLevelCap(level), [level]);

  const handleCustomLevel = (num: number) => {
    const clamped = Math.min(100, Math.max(1, num));
    const nextAsc = getValidAscension(clamped, ascension);
    onLevelChange(clamped, nextAsc);
    if (onTalentLevelsChange) {
      const cap = getBaseTalentLevelCap(clamped);
      onTalentLevelsChange({
        na: Math.min(talentLevels.na, cap),
        skill: Math.min(talentLevels.skill, cap),
        burst: Math.min(talentLevels.burst, cap),
      });
    }
  };

  const handlePreset = (pLv: number, pAsc: number) => {
    onLevelChange(pLv, pAsc);
    if (onTalentLevelsChange) {
      const cap = getBaseTalentLevelCap(pLv);
      onTalentLevelsChange({
        na: Math.min(talentLevels.na, cap),
        skill: Math.min(talentLevels.skill, cap),
        burst: Math.min(talentLevels.burst, cap),
      });
    }
  };

  const handleTalentChange = (key: "na" | "skill" | "burst", delta: number) => {
    if (!onTalentLevelsChange) return;
    const current = talentLevels[key] ?? 10;
    const nextVal = clampBaseTalentLevel(current + delta, level);
    onTalentLevelsChange({
      ...talentLevels,
      [key]: nextVal,
    });
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Level & Ascension controls */}
      <div className="bg-theme-bg/60 p-4 border border-theme-border rounded-lg space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme-text">
              {t("common.level")} & Ascension
            </span>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded border"
              style={{
                borderColor: `${accent}66`,
                backgroundColor: `${accent}15`,
                color: accent,
              }}
            >
              Lv. {level} / {getMaxLevelForAscension(validAsc, level)} (Phase {validAsc})
            </span>
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-1 flex-wrap">
            {LEVEL_PRESETS.map((p) => {
              const isSelected = level === p.lv && validAsc === p.asc;
              return (
                <button
                  key={`${p.lv}-${p.asc}`}
                  type="button"
                  onClick={() => handlePreset(p.lv, p.asc)}
                  className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition cursor-pointer ${
                    isSelected
                      ? "border-genshin-gold bg-genshin-gold/20 text-genshin-gold font-bold"
                      : "border-theme-border text-theme-text-muted hover:border-theme-border-hover hover:text-theme-text"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-[10px] text-theme-text-muted uppercase tracking-wider mb-1">
              Exact Level (1–100)
            </label>
            <NumericInput
              min={1}
              max={100}
              value={level}
              fallbackValue={100}
              onChange={handleCustomLevel}
              className="w-full bg-theme-bg border border-theme-border rounded px-3 py-1.5 text-xs text-theme-text font-bold focus:border-genshin-gold focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] text-theme-text-muted uppercase tracking-wider mb-1">
              Ascension Phase (0–6)
            </label>
            <select
              value={validAsc}
              onChange={(e) => onAscensionChange(parseInt(e.target.value, 10))}
              className="w-full bg-theme-bg border border-theme-border rounded px-3 py-1.5 text-xs text-theme-text font-semibold focus:border-genshin-gold focus:outline-none"
            >
              <option value={0}>Phase 0 (Max Lv. 20)</option>
              <option value={1}>Phase 1 (Max Lv. 40)</option>
              <option value={2}>Phase 2 (Max Lv. 50)</option>
              <option value={3}>Phase 3 (Max Lv. 60)</option>
              <option value={4}>Phase 4 (Max Lv. 70)</option>
              <option value={5}>Phase 5 (Max Lv. 80)</option>
              <option value={6}>Phase 6 (Max Lv. 90–100)</option>
            </select>
          </div>
        </div>

        {/* Masterless Stella Fortuna Ascension Callout */}
        {level === 90 && (
          <div className="mt-3 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <SparklesIcon className="w-3.5 h-3.5 text-amber-300" />
                <span>Ascend to Lv. 95</span>
              </div>
              <div className="text-[11px] text-theme-text-muted mt-0.5">
                Requires: <span className="font-semibold text-amber-200">Masterless Stella Fortuna ×1</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePreset(95, 6)}
                className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded bg-amber-500 text-black hover:bg-amber-400 transition cursor-pointer shadow-md"
              >
                Ascend → Lv. 95
              </button>
              <button
                type="button"
                onClick={() => handlePreset(100, 6)}
                className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider rounded border border-amber-500/50 text-amber-300 hover:bg-amber-500/20 transition cursor-pointer"
                title="Requires Masterless Stella Fortuna ×3 total"
              >
                To Lv. 100 (×3)
              </button>
            </div>
          </div>
        )}

        {level === 95 && (
          <div className="mt-3 p-3 rounded-lg border border-purple-500/40 bg-purple-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-purple-300">
                <SparklesIcon className="w-3.5 h-3.5 text-purple-300" />
                <span>Ascend to Lv. 100</span>
              </div>
              <div className="text-[11px] text-theme-text-muted mt-0.5">
                Requires: <span className="font-semibold text-purple-200">Masterless Stella Fortuna ×2</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handlePreset(100, 6)}
              className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded bg-purple-500 text-white hover:bg-purple-400 transition cursor-pointer shadow-md"
            >
              Ascend → Lv. 100
            </button>
          </div>
        )}

        {level === 100 && (
          <div className="mt-3 px-3 py-2 rounded-lg border border-genshin-gold/40 bg-genshin-gold/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-genshin-gold">
              <CrownIcon className="w-3.5 h-3.5 text-genshin-gold" />
              <span>MAX Level 100 (Masterless Stella Fortuna ×3 Active)</span>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-genshin-gold text-black">
              MAX
            </span>
          </div>
        )}
      </div>

      {/* Talent Levels */}
      {onTalentLevelsChange && (
        <div className="bg-theme-bg/60 p-4 border border-theme-border rounded-lg space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme-text">
              Combat Talents (Base Cap: Lv. {talentCap})
            </span>
            <span className="text-[10px] text-theme-text-muted">
              Auto-gated by Ascension
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Normal Attack */}
            <div className="bg-theme-bg/80 p-3 border border-theme-border rounded">
              <span className="block text-[10px] font-semibold text-theme-text-muted uppercase tracking-wider mb-1.5">
                Normal Attack
              </span>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleTalentChange("na", -1)}
                  disabled={talentLevels.na <= 1}
                  className="w-6 h-6 flex items-center justify-center text-xs font-bold border border-theme-border rounded hover:bg-theme-bg-secondary disabled:opacity-30 cursor-pointer"
                >
                  −
                </button>
                <span className="font-bold text-sm text-genshin-gold">
                  Lv. {talentLevels.na}
                </span>
                <button
                  type="button"
                  onClick={() => handleTalentChange("na", 1)}
                  disabled={talentLevels.na >= talentCap}
                  className="w-6 h-6 flex items-center justify-center text-xs font-bold border border-theme-border rounded hover:bg-theme-bg-secondary disabled:opacity-30 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Elemental Skill */}
            <div className="bg-theme-bg/80 p-3 border border-theme-border rounded">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-semibold text-theme-text-muted uppercase tracking-wider">
                  Elemental Skill
                </span>
                {cons[2] && (
                  <span className="text-[9px] font-bold px-1 rounded bg-genshin-purple/20 text-purple-300 border border-purple-500/40">
                    +3 (C3)
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleTalentChange("skill", -1)}
                  disabled={talentLevels.skill <= 1}
                  className="w-6 h-6 flex items-center justify-center text-xs font-bold border border-theme-border rounded hover:bg-theme-bg-secondary disabled:opacity-30 cursor-pointer"
                >
                  −
                </button>
                <span className="font-bold text-sm text-genshin-accent">
                  Lv. {talentLevels.skill}{cons[2] ? ` (${talentLevels.skill + 3})` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => handleTalentChange("skill", 1)}
                  disabled={talentLevels.skill >= talentCap}
                  className="w-6 h-6 flex items-center justify-center text-xs font-bold border border-theme-border rounded hover:bg-theme-bg-secondary disabled:opacity-30 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Elemental Burst */}
            <div className="bg-theme-bg/80 p-3 border border-theme-border rounded">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-semibold text-theme-text-muted uppercase tracking-wider">
                  Elemental Burst
                </span>
                {cons[4] && (
                  <span className="text-[9px] font-bold px-1 rounded bg-genshin-purple/20 text-purple-300 border border-purple-500/40">
                    +3 (C5)
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleTalentChange("burst", -1)}
                  disabled={talentLevels.burst <= 1}
                  className="w-6 h-6 flex items-center justify-center text-xs font-bold border border-theme-border rounded hover:bg-theme-bg-secondary disabled:opacity-30 cursor-pointer"
                >
                  −
                </button>
                <span className="font-bold text-sm text-genshin-teal">
                  Lv. {talentLevels.burst}{cons[4] ? ` (${talentLevels.burst + 3})` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => handleTalentChange("burst", 1)}
                  disabled={talentLevels.burst >= talentCap}
                  className="w-6 h-6 flex items-center justify-center text-xs font-bold border border-theme-border rounded hover:bg-theme-bg-secondary disabled:opacity-30 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Constellations */}
      {onConsChange && (
        <div className="bg-theme-bg/60 p-4 border border-theme-border rounded-lg space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme-text">
              {t("common.constellation")} (C1–C6)
            </span>
            <span className="text-[10px] text-theme-text-muted">
              Toggles operate independently
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 sm:gap-2">
            {[1, 2, 3, 4, 5, 6].map((cNum) => {
              const active = cons[cNum - 1];
              return (
                <button
                  key={cNum}
                  type="button"
                  onClick={() => {
                    const nextCons = [...cons];
                    nextCons[cNum - 1] = !active;
                    onConsChange(nextCons);
                  }}
                  className={`py-1.5 text-xs font-bold rounded border transition cursor-pointer ${
                    active
                      ? "border-genshin-purple bg-genshin-purple/20 text-purple-300 shadow-[0_0_8px_rgba(183,140,255,0.3)]"
                      : "border-theme-border text-theme-text-muted hover:border-theme-border-hover hover:text-theme-text"
                  }`}
                >
                  C{cNum}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface WeaponProgressionEditorProps {
  weaponName: string;
  rarity: number;
  level: number;
  ascension: number;
  refinement: number;
  onLevelChange: (level: number, ascension: number) => void;
  onAscensionChange: (ascension: number) => void;
  onRefinementChange: (refinement: number) => void;
  accent?: string;
  className?: string;
}

export function WeaponProgressionEditor({
  weaponName,
  rarity = 4,
  level = 90,
  ascension = 6,
  refinement = 1,
  onLevelChange,
  onAscensionChange,
  onRefinementChange,
  accent = "var(--genshin-teal)",
  className = "",
}: WeaponProgressionEditorProps) {
  const { t } = useLanguage();
  const validAsc = useMemo(() => getValidAscension(level, ascension), [level, ascension]);
  const canRefine = rarity >= 3;

  const handleCustomLevel = (num: number) => {
    const clamped = Math.min(90, Math.max(1, num));
    const nextAsc = getValidAscension(clamped, ascension);
    onLevelChange(clamped, nextAsc);
  };

  const handlePreset = (pLv: number, pAsc: number) => {
    onLevelChange(pLv, pAsc);
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Weapon Level & Ascension */}
      <div className="bg-theme-bg/60 p-4 border border-theme-border rounded-lg space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme-text">
              Weapon {t("common.level")} & Ascension
            </span>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded border"
              style={{
                borderColor: `${accent}66`,
                backgroundColor: `${accent}15`,
                color: accent,
              }}
            >
              Lv. {level} / {getMaxLevelForAscension(validAsc)} (Phase {validAsc})
            </span>
          </div>

          {/* Presets */}
          <div className="flex items-center gap-1 flex-wrap">
            {LEVEL_PRESETS.map((p) => {
              const isSelected = level === p.lv && validAsc === p.asc;
              return (
                <button
                  key={`${p.lv}-${p.asc}`}
                  type="button"
                  onClick={() => handlePreset(p.lv, p.asc)}
                  className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition cursor-pointer ${
                    isSelected
                      ? "border-genshin-teal bg-genshin-teal/20 text-genshin-teal"
                      : "border-theme-border text-theme-text-muted hover:border-theme-border-hover hover:text-theme-text"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-[10px] text-theme-text-muted uppercase tracking-wider mb-1">
              Weapon Level (1–90)
            </label>
            <NumericInput
              min={1}
              max={90}
              value={level}
              fallbackValue={90}
              onChange={handleCustomLevel}
              className="w-full bg-theme-bg border border-theme-border rounded px-3 py-1.5 text-xs text-theme-text font-bold focus:border-genshin-teal focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] text-theme-text-muted uppercase tracking-wider mb-1">
              Weapon Ascension (0–6)
            </label>
            <select
              value={validAsc}
              onChange={(e) => onAscensionChange(parseInt(e.target.value, 10))}
              className="w-full bg-theme-bg border border-theme-border rounded px-3 py-1.5 text-xs text-theme-text font-semibold focus:border-genshin-teal focus:outline-none"
            >
              <option value={0}>Phase 0 (Max Lv. 20)</option>
              <option value={1}>Phase 1 (Max Lv. 40)</option>
              <option value={2}>Phase 2 (Max Lv. 50)</option>
              <option value={3}>Phase 3 (Max Lv. 60)</option>
              <option value={4}>Phase 4 (Max Lv. 70)</option>
              <option value={5}>Phase 5 (Max Lv. 80)</option>
              <option value={6}>Phase 6 (Max Lv. 90)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Refinement */}
      <div className="bg-theme-bg/60 p-4 border border-theme-border rounded-lg space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-theme-text">
            {t("common.refinement")} (R1–R5)
          </span>
          {!canRefine ? (
            <span className="text-[10px] text-theme-text-muted italic">
              1★ / 2★ weapons cannot be refined
            </span>
          ) : (
            <span className="text-[10px] text-theme-text-muted">
              Scales weapon passive potency
            </span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {[1, 2, 3, 4, 5].map((r) => {
            const isSelected = refinement === r;
            return (
              <button
                key={r}
                type="button"
                disabled={!canRefine}
                onClick={() => onRefinementChange(r)}
                className={`py-1.5 text-[11px] sm:text-xs font-bold rounded border transition ${
                  !canRefine
                    ? "opacity-30 cursor-not-allowed border-theme-border text-theme-text-muted"
                    : isSelected
                    ? "border-genshin-gold bg-genshin-gold/20 text-genshin-gold shadow-[0_0_8px_rgba(235,190,105,0.3)] cursor-pointer"
                    : "border-theme-border text-theme-text-muted hover:border-theme-border-hover hover:text-theme-text cursor-pointer"
                }`}
              >
                R{r}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
