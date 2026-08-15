"use client";

import { useEffect, useState } from "react";
import type { DamageSource, DamageSourceKey } from "@/lib/damage";
import { getBaseTalentLevelCap } from "@/lib/stat-engine";
import { useLanguage } from "@/components/LanguageProvider";
import { SparklesIcon } from "@/components/damage/ui";

type TalentSkill = {
  key: "combat1" | "combat2" | "combat3";
  name: string;
  params: { label: string; params: Record<string, number[]> }[];
};

/** Talent DB skill key → UI group + label. */
const GROUPS: {
  sourceKey: TalentSkill["key"];
  group: DamageSource["group"];
  label: string;
}[] = [
  { sourceKey: "combat1", group: "na", label: "Normal · Charged · Plunge" },
  { sourceKey: "combat2", group: "skill", label: "Elemental Skill" },
  { sourceKey: "combat3", group: "burst", label: "Elemental Burst" },
];

const GROUP_HEADER: Record<DamageSource["group"], string> = {
  na: "Normal · Charged · Plunge (NA)",
  skill: "Elemental Skill (Skill)",
  burst: "Elemental Burst (Ultimate)",
  const: "Constellation Damage (Const)",
  passive: "Passive Damage (Passive)",
};

const GROUP_LABEL: Record<DamageSource["group"], string> = {
  na: "NA",
  skill: "SKILL",
  burst: "BURST",
  const: "CONST",
  passive: "PASSIVE",
};

export type TalentLevels = {
  na: number;
  skill: number;
  burst: number;
};

/**
 * Maps constellation 3 / 5 talent level boosts (+3) to the corresponding skill.
 */
function consTalentBoost(
  sourceKey: TalentSkill["key"],
  cons: boolean[] | undefined
): { boost: number; conSource?: string } {
  if (!cons) return { boost: 0 };
  if (sourceKey === "combat2" && cons[2]) return { boost: 3, conSource: "C3" };
  if (sourceKey === "combat3" && cons[4]) return { boost: 3, conSource: "C5" };
  return { boost: 0 };
}

export function TalentSourcesPicker({
  charName,
  sources,
  onChange,
  baseline,
  onBaseline,
  accent,
  disabled,
  charLv,
  cons,
  levels,
  onLevels,
  extraLevels,
}: {
  charName: string;
  sources: DamageSource[];
  onChange: (sources: DamageSource[]) => void;
  baseline: DamageSourceKey;
  onBaseline: (key: DamageSourceKey) => void;
  accent: string;
  disabled?: boolean;
  /** Character level — determines valid base talent level cap. */
  charLv?: number;
  cons?: boolean[];
  /** Manual talent levels (bounded 1..cap). */
  levels?: TalentLevels;
  onLevels?: (l: TalentLevels) => void;
  /** Effective-level modifiers from passives / party (e.g. Tartaglia NA +1). */
  extraLevels?: TalentLevels;
}) {
  const { t } = useLanguage();
  const [talents, setTalents] = useState<TalentSkill[]>([]);
  const [error, setError] = useState("");
  const [loadedFor, setLoadedFor] = useState("");
  const [formedFor, setFormedFor] = useState("");
  const [localLevels, setLocalLevels] = useState<TalentLevels | null>(null);

  /* Max base talent level allowed for this character's level (Genshin progression rules) */
  const baseCap = getBaseTalentLevelCap(charLv ?? 90);

  const clampLv = (v: number) => Math.max(1, Math.min(baseCap, Math.round(v)));

  const manual: TalentLevels = {
    na: clampLv(levels?.na ?? localLevels?.na ?? baseCap),
    skill: clampLv(levels?.skill ?? localLevels?.skill ?? baseCap),
    burst: clampLv(levels?.burst ?? localLevels?.burst ?? baseCap),
  };

  const setManual = (g: keyof TalentLevels, v: number) => {
    const next = { ...manual, [g]: clampLv(v) };
    if (onLevels) onLevels(next);
    else setLocalLevels(next);
  };

  /* ---- fetch talents once per character ---- */
  useEffect(() => {
    if (!charName) {
      setTalents([]);
      setLoadedFor("");
      setFormedFor("");
      setError("");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setError("");
        const res = await fetch(`/api/talents?character=${encodeURIComponent(charName)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (cancelled) return;
        /* API returns { char, talents, error } — extract the talents array.
           Also accept a bare array for backward-compat with earlier API shapes. */
        const talentArr = Array.isArray(data) ? data : Array.isArray(data?.talents) ? data.talents : [];
        setTalents(talentArr);
        setLoadedFor(charName);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setTalents([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [charName]);

  /** Effective level for a given skill = base manual level + C3/C5 boost + party extra levels. */
  const effectiveLevel = (sourceKey: TalentSkill["key"]): number => {
    const group =
      sourceKey === "combat1" ? "na" : sourceKey === "combat2" ? "skill" : "burst";
    const base = manual[group];
    const { boost: cBoost } = consTalentBoost(sourceKey, cons);
    const eBoost = extraLevels?.[group] ?? 0;
    return Math.max(1, Math.min(15, base + cBoost + eBoost));
  };

  const fresh = loadedFor === charName && talents.length > 0;

  /* ---- rebuild damage sources on talent / level / constellation change ---- */
  useEffect(() => {
    if (!fresh) return;

    const newSources: DamageSource[] = [];

    for (const g of GROUPS) {
      const skill = talents.find((s) => s.key === g.sourceKey);
      if (!skill) continue;

      const effLv = effectiveLevel(g.sourceKey);
      const lvIndex = effLv - 1;

      for (let i = 0; i < skill.params.length; i++) {
        const p = skill.params[i];
        let pct = 0;

        for (const [subLabel, vals] of Object.entries(p.params)) {
          if (Array.isArray(vals) && vals.length > 0) {
            const val = vals[Math.min(lvIndex, vals.length - 1)];
            if (typeof val === "number" && !isNaN(val) && val > 0) {
              pct = val * 100;
              break;
            }
          }
        }

        if (pct <= 0) continue;

        const key: DamageSourceKey = `${g.group}-${i}`;
        const prev = sources.find((s) => s.key === key);
        const enabled = prev ? prev.enabled : g.group === "burst";

        const cleanLabel = (p.label || "")
          .replace(/\|?\{param\d+:[^}]+\}/gi, "")
          .replace(/\{[^}]+\}/g, "")
          .replace(/\s+/g, " ")
          .trim();

        newSources.push({
          key,
          sourceKey: g.sourceKey,
          label: cleanLabel || p.label,
          group: g.group,
          mult: pct,
          enabled,
          skillName: skill.name,
        });
      }
    }

    if (newSources.length > 0) {
      onChange(newSources);
      setFormedFor(charName);

      if (!newSources.some((s) => s.key === baseline && s.enabled)) {
        const firstBurst = newSources.find((s) => s.group === "burst");
        const firstEnabled = newSources.find((s) => s.enabled);
        if (firstBurst) onBaseline(firstBurst.key);
        else if (firstEnabled) onBaseline(firstEnabled.key);
      }
    }
  }, [
    fresh,
    talents,
    charName,
    manual.na,
    manual.skill,
    manual.burst,
    cons?.[2],
    cons?.[4],
    extraLevels?.na,
    extraLevels?.skill,
    extraLevels?.burst,
  ]);

  const toggleEnabled = (key: DamageSourceKey, enabled: boolean) => {
    const cur = sources.find((s) => s.key === key)?.enabled;
    const updated = sources.map((s) => (s.key === key ? { ...s, enabled } : s));
    onChange(updated);

    if (!enabled && baseline === key && cur) {
      const fallback = sources.find((s) => s.key !== key && s.enabled);
      if (fallback) onBaseline(fallback.key);
    }
  };

  const rows = sources.filter((s) => s.group !== "const" && s.group !== "passive");
  const kitRows = sources.filter((s) => s.group === "const" || s.group === "passive");

  /** Render one damage row */
  const renderRow = (s: DamageSource) => {
    const isBaseline = baseline === s.key;
    const isConstPassive = s.group === "const" || s.group === "passive";
    return (
      <div
        key={s.key}
        className={`flex items-center justify-between gap-3 p-3 border rounded transition ${
          isBaseline
            ? "border-genshin-accent bg-genshin-accent-soft/10 shadow-[0_0_0_1px_var(--genshin-accent)]"
            : isConstPassive
              ? "border-theme-border opacity-70"
              : s.enabled
                ? "border-theme-border hover:border-theme-border-hover hover:bg-theme-bg-secondary/30"
                : "border-theme-border text-theme-text-muted opacity-50"
        }`}
      >
        {/* Left section: Checkbox + Baseline ★ + Label & Skill Name */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {!isConstPassive && (
            <label
              className="flex items-center cursor-pointer shrink-0"
              title={s.enabled ? "Disable this source" : "Enable this source"}
            >
              <input
                type="checkbox"
                checked={s.enabled}
                onChange={(e) => toggleEnabled(s.key, e.target.checked)}
                className="w-4 h-4 accent-[var(--genshin-gold)] cursor-pointer"
                aria-label={`Toggle ${s.label}`}
              />
            </label>
          )}

          <button
            type="button"
            onClick={() => (isConstPassive || s.enabled) && onBaseline(s.key)}
            disabled={!isConstPassive && (disabled || !s.enabled)}
            title={isBaseline ? "Current baseline damage hit" : "Make this the baseline indicator"}
            className={`shrink-0 w-6 h-6 flex items-center justify-center text-xs font-bold border transition cursor-pointer disabled:cursor-not-allowed rounded ${
              isBaseline
                ? "border-genshin-gold bg-genshin-gold text-theme-bg"
                : "border-theme-border text-theme-text-muted hover:text-theme-text"
            }`}
          >
            ★
          </button>

          <div
            className="min-w-0 flex-1 cursor-pointer"
            onClick={() => (isConstPassive || s.enabled) && onBaseline(s.key)}
          >
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[9px] px-1.5 py-0.2 bg-theme-bg-secondary border border-theme-border-light text-theme-text-muted uppercase tracking-wider rounded font-mono shrink-0">
                {GROUP_LABEL[s.group]}
              </span>
                      <span
                className="text-xs font-semibold tracking-wide break-words leading-tight"
                style={{ color: isBaseline && (isConstPassive || s.enabled) ? accent : "var(--theme-text)" }}
              >
                {s.label}
              </span>
            </div>
            {s.skillName && (
              <span className="block text-[10px] text-theme-text-muted break-words leading-tight mt-0.5">
                {s.skillName}
              </span>
            )}
          </div>
        </div>

        {/* Right section: Talent scaling derived strictly from database */}
        <div className="shrink-0">
          <span
            className="text-sm sm:text-base font-bold tabular-nums"
            style={{ color: accent }}
            title="Talent scaling multiplier (derived from database)"
          >
            {s.enabled && s.mult > 0 ? `${Math.round(s.mult)}%` : "—"}
          </span>
        </div>
      </div>
    );
  };

  const levelKeyByGroup = (gLabel: string): keyof TalentLevels =>
    gLabel === "Elemental Skill" ? "skill" : gLabel === "Elemental Burst" ? "burst" : "na";

  return (
    <div className="space-y-4">
      {/* Dynamic Talent Level Controls with Constellation Boost Integration */}
      <div className="border border-theme-border bg-theme-bg-secondary/40 p-3.5 rounded-md">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold tracking-wider uppercase text-theme-text flex items-center gap-1.5">
            <SparklesIcon className="w-3.5 h-3.5 text-genshin-gold" />
            <span>Dynamic Talent Levels</span>
          </span>
          <span className="text-[10px] text-theme-text-muted">
            Base Level Cap: Lv {baseCap} (Character Lv {charLv})
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {GROUPS.map((g) => {
            const key = levelKeyByGroup(g.label);
            const baseLv = manual[key];
            const effLv = effectiveLevel(g.sourceKey);
            const { boost: conBoost, conSource } = consTalentBoost(g.sourceKey, cons);
            const extraBoost = extraLevels?.[key] ?? 0;
            const totalBoost = conBoost + extraBoost;

            return (
              <div
                key={g.sourceKey}
                className="border border-theme-border bg-theme-bg-secondary/60 p-2.5 rounded flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[10px] font-semibold text-theme-text-secondary uppercase tracking-wider break-words leading-tight">
                    {g.label.split("·")[0].trim()}
                  </span>
                  <span className="text-[9px] text-theme-text-muted">
                    Max Lv {baseCap}
                  </span>
                </div>

                    <div className="flex items-center justify-between gap-2 mt-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-theme-text tabular-nums">
                          Lv {baseLv}
                        </span>
                        {conBoost > 0 && (
                          <span
                            className="text-[9px] px-1.5 py-0.2 bg-purple-500/20 text-purple-300 font-bold rounded border border-purple-500/40"
                            title={`Base Talent: ${baseLv} · ${conSource} Bonus: +${conBoost} · Effective Talent: ${effLv}`}
                          >
                            {conSource} +{conBoost}
                          </span>
                        )}
                        {totalBoost > 0 && (
                          <span
                            className="text-[9px] px-1.5 py-0.2 bg-genshin-gold/20 text-genshin-gold font-bold rounded border border-genshin-gold/40"
                            title={`Base Talent: ${baseLv} · Total Bonus: +${totalBoost} · Effective Talent: ${effLv}`}
                          >
                            Eff {effLv}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setManual(key, baseLv - 1)}
                          disabled={baseLv <= 1 || disabled}
                          className="w-7 h-7 flex items-center justify-center font-bold text-xs border border-theme-border hover:border-theme-border-hover bg-theme-bg/60 text-theme-text rounded disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition"
                          aria-label={`Decrease ${g.label} level`}
                        >
                          −
                        </button>
                        <button
                          type="button"
                          onClick={() => setManual(key, baseLv + 1)}
                          disabled={baseLv >= baseCap || disabled}
                          className="w-7 h-7 flex items-center justify-center font-bold text-xs border border-theme-border hover:border-theme-border-hover bg-theme-bg/60 text-theme-text rounded disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition"
                          aria-label={`Increase ${g.label} level`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Damage rows by group */}
          <div className="genshin-frame block bg-theme-bg-secondary/50 p-4 space-y-4">
            {(["na", "skill", "burst"] as const).map((group) => {
              const groupRows = rows.filter((r) => r.group === group);
              if (groupRows.length === 0) return null;
              return (
                <div key={group} className="space-y-1.5">
                  <span className="block text-[9px] tracking-widest uppercase text-theme-text-muted pt-1">
                    {GROUP_HEADER[group]}
                  </span>
                  {groupRows.map(renderRow)}
                </div>
              );
            })}

            {kitRows.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-theme-border-light">
                <span className="block text-[9px] tracking-widest uppercase text-theme-text-muted">
                  Kit / Passive Damage Sources
                </span>
                {kitRows.map(renderRow)}
              </div>
            )}
          </div>
        </div>
      );
    }