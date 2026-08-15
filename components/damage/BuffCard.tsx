"use client";

import React from "react";
import type { ActiveBuff, TeamBuffValue } from "@/lib/team";
import type { EffectRuntimeState } from "@/lib/effect-state";
import { EffectStateControl } from "@/components/damage/EffectStateControl";
import { BUFF_FIELDS } from "@/lib/team";

const BUFF_FIELDS_MAP = Object.fromEntries(
  BUFF_FIELDS.map((f) => [f.key, f])
);

export interface BuffCardProps {
  buff: ActiveBuff;
  state?: EffectRuntimeState;
  onToggle: (enabled: boolean) => void;
  onState: (buffId: string, next: EffectRuntimeState) => void;
  accent?: string;
  sourceLabel?: string;
}

export function BuffCard({
  buff,
  state,
  onToggle,
  onState,
  accent = "var(--genshin-gold)",
  sourceLabel,
}: BuffCardProps) {
  const isEnabled = !buff.locked;

  // Determine target badge and styling
  let targetLabel = "BUFFS SELF";
  let targetStyle = "border-blue-500/40 bg-blue-500/10 text-blue-300";

  const hasShred = !!(buff.value.resShred || buff.value.resShredPhys || buff.value.defShred);
  if (hasShred || buff.scope === "enemy" as any) {
    targetLabel = "DEBUFFS ENEMY";
    targetStyle = "border-purple-500/40 bg-purple-500/10 text-purple-300";
  } else if (buff.scope === "team" || buff.scope === "party" as any) {
    targetLabel = "BUFFS PARTY";
    targetStyle = "border-emerald-500/40 bg-emerald-500/10 text-emerald-300";
  } else if (buff.scope === "active" as any || buff.scope === "main_dps" as any) {
    targetLabel = "BUFFS ACTIVE CHAR";
    targetStyle = "border-amber-500/40 bg-amber-500/10 text-amber-300";
  }

  // Extract all non-zero numeric stats
  const statEntries: Array<{ key: string; label: string; valueStr: string; isNegative: boolean }> = [];
  for (const [key, val] of Object.entries(buff.value)) {
    if (typeof val !== "number" || val === 0) continue;
    const field = BUFF_FIELDS_MAP[key as keyof typeof BUFF_FIELDS_MAP];
    const label = field?.label ?? key;
    const isPct = key.endsWith("Pct") || key === "critRate" || key === "critDmg" || key === "er"
      || key.startsWith("dmgBonus") || key.startsWith("resShred") || key === "defShred" || key === "shieldStrength" || key.includes("Bonus");
    
    const isShredKey = key === "resShred" || key === "resShredPhys" || key === "defShred";
    const displayVal = isShredKey ? `-${Math.abs(val)}%` : `${val > 0 ? "+" : ""}${val}${isPct ? "%" : ""}`;

    statEntries.push({
      key,
      label,
      valueStr: displayVal,
      isNegative: isShredKey || val < 0,
    });
  }

  // If talent level mod exists
  if (buff.talentLv) {
    statEntries.push({
      key: `talent_${buff.talentLv.talent}`,
      label: `${buff.talentLv.talent.toUpperCase()} TALENT`,
      valueStr: `+${buff.talentLv.value}`,
      isNegative: false,
    });
  }

  return (
    <div
      className={`border rounded transition ${
        isEnabled
          ? "border-theme-border bg-theme-bg-secondary/40 shadow-sm"
          : "border-theme-border/50 bg-theme-bg-secondary/15 opacity-60"
      }`}
    >
      {/* Top Header: Source, Target Badge & Master Switch */}
      <div className="p-3 pb-2 flex items-start justify-between gap-3 border-b border-theme-border-light/60">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-xs font-bold text-theme-text tracking-wide">
              {buff.name}
            </span>
            <span
              className={`text-[8.5px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider border ${targetStyle}`}
            >
              {targetLabel}
            </span>
            {sourceLabel && (
              <span className="text-[9px] text-theme-text-muted uppercase tracking-wider">
                · {sourceLabel}
              </span>
            )}
          </div>

          {/* Prominent Stat Badges */}
          {statEntries.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap mt-2">
              {statEntries.map((st) => (
                <span
                  key={st.key}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                    st.isNegative
                      ? "border-purple-500/40 bg-purple-500/10 text-purple-200"
                      : "border-genshin-gold/40 bg-genshin-gold/10 text-genshin-gold"
                  }`}
                >
                  <span className="text-theme-text-secondary uppercase text-[9px] tracking-wider">
                    {st.label}:
                  </span>
                  <span className="font-bold tabular-nums">{st.valueStr}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Master ON/OFF Switch */}
        <button
          type="button"
          onClick={() => onToggle(!isEnabled)}
          className={`shrink-0 text-[9px] font-bold px-2.5 py-1 rounded uppercase tracking-wider border transition cursor-pointer ${
            isEnabled
              ? "bg-genshin-accent text-theme-bg border-genshin-accent shadow-[0_0_8px_rgba(202,165,107,0.3)]"
              : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover"
          }`}
        >
          {isEnabled ? "ACTIVE" : "INACTIVE"}
        </button>
      </div>

      {/* Description (Displayed exactly ONCE) */}
      <div className="p-3 pt-2">
        <p className="text-[10px] text-theme-text-muted leading-relaxed">
          {buff.desc}
        </p>

        {/* Trigger, Duration & Cooldown metadata pills */}
        {(buff.trigger || buff.durationInfo || buff.cooldown) && (
          <div className="flex items-center gap-2 flex-wrap mt-2 pt-2 border-t border-theme-border-light/40 text-[9px] text-theme-text-secondary">
            {buff.trigger && (
              <span className="inline-flex items-center gap-1 bg-theme-bg/60 px-1.5 py-0.5 rounded border border-theme-border-light">
                <span className="text-theme-text-muted uppercase">Trigger:</span>
                <span className="font-medium text-theme-text">{buff.trigger}</span>
              </span>
            )}
            {buff.durationInfo && (
              <span className="inline-flex items-center gap-1 bg-theme-bg/60 px-1.5 py-0.5 rounded border border-theme-border-light">
                <span className="text-theme-text-muted uppercase">Duration:</span>
                <span className="font-medium text-theme-text">{buff.durationInfo.seconds}s</span>
              </span>
            )}
            {buff.cooldown && (
              <span className="inline-flex items-center gap-1 bg-theme-bg/60 px-1.5 py-0.5 rounded border border-theme-border-light">
                <span className="text-theme-text-muted uppercase">Cooldown:</span>
                <span className="font-medium text-theme-text">{buff.cooldown.seconds}s</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Interactive Stacks & Condition Controls */}
      {isEnabled && (
        <EffectStateControl
          buff={buff}
          state={state}
          onState={onState}
          accent={accent}
        />
      )}
    </div>
  );
}
