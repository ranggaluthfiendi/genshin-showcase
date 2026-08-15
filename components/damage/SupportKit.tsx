"use client";

import { useMemo, useState } from "react";
import type { DamageSource, DamageSourceKey } from "@/lib/damage";
import { showcaseDamage, type AggregatedBuffs } from "@/lib/damage";
import { addBuff as mergeBuffValues } from "@/lib/team";
import type { TeamMember, ActiveBuff } from "@/lib/team";
import { TalentSourcesPicker, type TalentLevels } from "@/components/damage/TalentSourcesPicker";
import { KitPanel } from "@/components/damage/KitPanel";
import { getBaseTalentLevelCap } from "@/lib/stat-engine";

/** Default enemy baseline for the support damage preview (Standard Enemy,
 *  Lv90) so a freshly picked support already predicts real numbers. */
const DEFAULT_ENEMY = {
  id: "normal",
  name: "Standard Enemy",
  res: 10,
  resPhys: 10,
  level: 90,
};

const ZERO_LEVELS: TalentLevels = { na: 0, skill: 0, burst: 0 };

function formatNum(v: number): string {
  if (!isFinite(v)) return "0";
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(v / 1000).toFixed(1)}k`;
  return Math.round(v).toString();
}

/**
 * Full support character kit — the SAME system the Main DPS uses, just
 * collapsed by default so the showcase stays focused:
 *  - editable Character Stats (handled by the parent grid)
 *  - editable Talent Levels (1..cap) + effective level = manual + C3/C5 + kit
 *  - every talent row is a real damage source, with a live damage preview
 *  - weapon/artifact/kit self-buffs flow into the preview automatically
 *  - complete Kit & Passive descriptions (Normal/Skill/Burst/A1/A4/Utility/C1..C6)
 */
export function SupportKit({
  member,
  buffs,
  extraLevels = ZERO_LEVELS,
  accent,
  roleLabel = "Support",
}: {
  member: TeamMember;
  /** This member's resolved active buffs (kit / weapon / artifact). */
  buffs: ActiveBuff[];
  /** Talent-level modifiers reaching this member (party passives etc.). */
  extraLevels?: TalentLevels;
  accent: string;
  roleLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [sources, setSources] = useState<DamageSource[]>([]);
  const [baseline, setBaseline] = useState<DamageSourceKey>("burst");
  
  const memberLv = member.level ?? 90;
  const initialCap = getBaseTalentLevelCap(memberLv);
  const [levels, setLevels] = useState<TalentLevels>({
    na: initialCap,
    skill: initialCap,
    burst: initialCap,
  });

  /* merge this member's SELF-scope buffs (own weapon/kit/artifact) into the
     damage preview — team-scope ones target the main DPS, not themselves. */
  const selfBuffs = useMemo(() => {
    let acc: Partial<AggregatedBuffs> = {};
    for (const b of buffs) {
      if (b.locked) continue;
      if (b.scope === "self") acc = mergeBuffValues(acc, b.value);
    }
    /* the member's own stat overrides (DMG%, CRIT) are baseline input */
    acc.dmgBonus = (acc.dmgBonus ?? 0) + (member.stats.dmgBonus ?? 0);
    acc.dmgBonusPhys = (acc.dmgBonusPhys ?? 0) + (member.stats.dmgBonusPhys ?? 0);
    acc.critRate = (acc.critRate ?? 0) + (member.stats.critRate ?? 0);
    acc.critDmg = (acc.critDmg ?? 0) + (member.stats.critDmg ?? 0);
    acc.er = (acc.er ?? 0) + (member.stats.er ?? 0);
    return acc;
  }, [buffs, member.stats]);

  /* live damage preview — one row per talent source, real calc */
  const preview = useMemo(() => {
    const s = sources.find((x) => x.key === baseline) ?? sources[0];
    if (!s || !s.enabled || s.mult <= 0) return null;
    const r = showcaseDamage({
      baseAtk: member.stats.atk,
      scaleStat: "atk",
      talentMult: s.mult,
      critRate: member.stats.critRate,
      critDmg: member.stats.critDmg,
      charLv: memberLv,
      state: DEFAULT_ENEMY,
      stacks: 0,
      stackPer: 0,
      activeBuffIds: [],
      buffs: selfBuffs as AggregatedBuffs,
      dmgType: "elemental",
      element: member.element,
      sources,
      baseline: s.key,
    });
    return r.critHit * (s.hits ?? 1);
  }, [sources, baseline, member.stats, member.element, memberLv, selfBuffs]);

  const talentName = (k: DamageSourceKey): string => {
    const src = sources.find((x) => x.key === k);
    return src ? `${src.skillName ?? ""} ${src.label}`.trim() : k;
  };

  return (
    <div className="genshin-frame block bg-theme-bg-secondary/50 p-3 mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
      >
        <span className="flex items-center gap-2 text-[10px] tracking-[0.2em] uppercase text-theme-text-secondary">
          <span className="text-[9px] tracking-widest uppercase text-theme-text-muted">
            {roleLabel} Kit
          </span>
          <span className="text-[9px] text-theme-text-muted normal-case">
            talents · damage · full kit (same as Main DPS)
          </span>
        </span>
        <span className="text-[10px] text-theme-text-muted">{open ? "▴" : "▾"}</span>
      </button>

      {preview !== null && (
        <span className="mt-2 flex items-center justify-between gap-3 border border-theme-border-light bg-theme-bg-secondary/40 px-3 py-2">
          <span className="text-[9px] tracking-[0.2em] uppercase text-theme-text-muted break-words">
            {talentName(baseline)}
          </span>
          <span className="text-sm font-bold tabular-nums" style={{ color: accent }}>
            {formatNum(preview)}
          </span>
        </span>
      )}

      {open && (
        <div className="mt-3 space-y-3">
          <TalentSourcesPicker
            charName={member.charName}
            sources={sources}
            baseline={baseline}
            onChange={setSources}
            onBaseline={setBaseline}
            accent={accent}
            charLv={memberLv}
            cons={member.cons}
            levels={levels}
            onLevels={setLevels}
            extraLevels={extraLevels}
          />
          <KitPanel
            charName={member.charName}
            accent={accent}
            title={`${member.charName || roleLabel} Full Kit & Passives`}
          />
        </div>
      )}
    </div>
  );
}
