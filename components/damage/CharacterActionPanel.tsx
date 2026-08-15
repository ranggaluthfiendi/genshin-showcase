"use client";

import React, { useMemo } from "react";
import type { EffectRuntimeState } from "@/lib/effect-state";
import type { ActiveBuff } from "@/lib/team";

export interface CharacterActionPanelProps {
  charName: string;
  vision?: string;
  isMainDps?: boolean;
  /** Active buffs for this character / equipped weapon / equipped artifacts */
  buffList?: ActiveBuff[];
  /** Active state flags (e.g. Nightsoul's Blessing, Opal Shield, etc.) */
  effectState?: Record<string, EffectRuntimeState>;
  /** Toggle handler for a state flag */
  onToggleStateFlag?: (buffId: string, flag: string, active: boolean) => void;
  /** Enabled buffs/actions map */
  enabled?: Record<string, boolean>;
  /** Toggle handler for an action/buff */
  onToggleAction?: (actionId: string, enabled: boolean) => void;
  accent?: string;
}

export function CharacterActionPanel({
  charName,
  vision = "Pyro",
  isMainDps = true,
  buffList = [],
  effectState = {},
  onToggleStateFlag,
  enabled = {},
  onToggleAction,
  accent = "var(--genshin-gold)",
}: CharacterActionPanelProps) {
  if (!charName) return null;

  // Dynamically discover all applicable conditions from equipped items & active buffs
  const dynamicStates = useMemo(() => {
    const discovered: Array<{
      id: string;
      buffId?: string;
      label: string;
      sourceName: string;
      conditionTarget: string;
      effectTarget: string;
      desc: string;
      trigger?: string;
      duration?: number;
      multiplier?: number;
      isBuffToggle?: boolean;
      isWidsith?: boolean;
      widsithNote?: string;
    }> = [];

    const isNightsoulChar = [
      "Mavuika", "Citlali", "Xilonen", "Chasca", "Kinich", "Mualani", "Ororon", "Iansan", "Kachina"
    ].includes(charName);

    if (isNightsoulChar) {
      discovered.push({
        id: "state-nightsoul",
        label: "Nightsoul's Blessing",
        sourceName: `${charName} Skill / Nightsoul`,
        conditionTarget: "self",
        effectTarget: "self",
        desc: "Activates Nightsoul state for character talents, weapon multipliers (+75% passive) & Cinder City 4pc (+40% DMG)",
      });
    }

    const seenLabels = new Set(discovered.map((d) => d.label));

    for (const b of buffList) {
      const cond = b.conditionInfo;
      const condTarget = b.conditionTarget ?? (cond?.type === "enemy_hp_below" ? "enemy" : "self");
      const effTarget = b.effectTarget ?? (b.scope === "team" ? "party" : "self");

      if (cond && !seenLabels.has(cond.label)) {
        seenLabels.add(cond.label);
        let desc = `Condition from ${b.name}`;

        if (cond.type === "hp_below") {
          desc = `Triggers when ${b.name} wielder's HP is below ${cond.value ?? 50}%`;
        } else if (cond.type === "enemy_hp_below") {
          desc = `Triggers when hitting opponent with HP below ${cond.value ?? 30}%`;
        } else if (cond.type === "shielded") {
          desc = `Active while protected by a shield (from ${b.name})`;
        } else if (cond.multiplier) {
          desc = `Boosts ${b.name} effects by ×${cond.multiplier} when active`;
        }

        discovered.push({
          id: `cond-${cond.label.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
          buffId: b.id,
          label: cond.label,
          sourceName: b.name,
          conditionTarget: condTarget,
          effectTarget: effTarget,
          desc,
          multiplier: cond.multiplier,
        });
      }

      // Also expose triggered effects (like Lisa A4, Citlali A4, etc.)
      if (b.trigger && !seenLabels.has(b.name)) {
        seenLabels.add(b.name);
        discovered.push({
          id: b.id,
          buffId: b.id,
          label: b.name,
          sourceName: `${b.source.toUpperCase()} · ${b.trigger}`,
          conditionTarget: condTarget,
          effectTarget: effTarget,
          trigger: b.trigger,
          duration: b.durationInfo?.seconds,
          desc: b.desc,
          isBuffToggle: true,
        });
      }

      // Check for The Widsith
      if (b.name.toLowerCase().includes("widsith") || b.widsithNote !== undefined) {
        if (!seenLabels.has("The Widsith Theme Song")) {
          seenLabels.add("The Widsith Theme Song");
          discovered.push({
            id: b.id,
            buffId: b.id,
            label: "The Widsith Theme Song",
            sourceName: "The Widsith · Passive (Debut)",
            conditionTarget: "self",
            effectTarget: "self",
            desc: "Select 1 active song: Recitative (ATK%), Aria (DMG%), Interlude (EM), or None",
            isWidsith: true,
            widsithNote: b.widsithNote || effectState[b.id]?.widsithNote || "aria",
          });
        }
      }
    }

    return discovered;
  }, [charName, buffList, effectState]);

  if (dynamicStates.length === 0) {
    return (
      <div className="genshin-frame block bg-theme-bg-secondary/40 p-3 text-center">
        <p className="text-[10px] text-theme-text-muted">
          All equipped passives, artifacts, and talents for <span className="font-semibold text-theme-text">{charName}</span> are currently static or evaluated automatically based on combat context.
        </p>
      </div>
    );
  }

  return (
    <div className="genshin-frame block bg-theme-bg-secondary/50 p-4">
      <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-theme-border-light">
        <span
          className="text-[10px] md:text-[11px] tracking-[0.2em] uppercase font-bold"
          style={{ color: accent }}
        >
          {charName} Context &amp; Combat States
        </span>
        <span className="text-[9px] text-theme-text-muted">
          Equipped-Scoped · {dynamicStates.length} Active {dynamicStates.length === 1 ? "Condition" : "Conditions"}
        </span>
      </div>

      <p className="text-[10px] text-theme-text-muted mb-3">
        Toggle combat state assumptions for {charName}. Only conditions originating from currently equipped weapons, artifacts, or talents appear below.
      </p>

      {/* Dynamic Combat States Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {dynamicStates.map((st) => {
          if (st.isWidsith) {
            const currentNote = effectState[st.buffId || st.id]?.widsithNote || st.widsithNote || "aria";
            return (
              <div
                key={st.id}
                className="p-3 border rounded border-genshin-gold/50 bg-genshin-gold/5 sm:col-span-2"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <div>
                    <span className="text-xs font-bold text-genshin-gold block">
                      The Widsith · Active Theme Song
                    </span>
                    <span className="text-[8.5px] text-theme-text-muted uppercase tracking-wider">
                      Mutually Exclusive Selection (Only 1 Active)
                    </span>
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {(["recitative", "aria", "interlude", "none"] as const).map((note) => {
                      const isSel = currentNote === note;
                      const noteLabel =
                        note === "recitative"
                          ? "Recitative (ATK%)"
                          : note === "aria"
                          ? "Aria (DMG%)"
                          : note === "interlude"
                          ? "Interlude (EM)"
                          : "None (Off)";
                      return (
                        <button
                          key={note}
                          type="button"
                          onClick={() => {
                            if (st.buffId && onToggleStateFlag) {
                              onToggleStateFlag(st.buffId, "widsithNote", note as any);
                            }
                            if (st.buffId && onToggleAction) {
                              onToggleAction(st.buffId, note !== "none");
                              onToggleAction(`${st.buffId}-recitative`, note === "recitative");
                              onToggleAction(`${st.buffId}-aria`, note === "aria");
                              onToggleAction(`${st.buffId}-interlude`, note === "interlude");
                            }
                          }}
                          className={`text-[9px] font-bold px-2 py-1 rounded transition cursor-pointer border ${
                            isSel
                              ? "bg-genshin-gold text-black border-genshin-gold shadow-sm"
                              : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover bg-theme-bg/60"
                          }`}
                        >
                          {noteLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <p className="text-[9.5px] text-theme-text-muted mt-1 leading-relaxed">
                  {currentNote === "recitative" && "Currently granting massive ATK% bonus (+60%..+120%)."}
                  {currentNote === "aria" && "Currently granting massive All Elemental DMG% bonus (+48%..+96%)."}
                  {currentNote === "interlude" && "Currently granting massive Elemental Mastery (+240..+480 EM)."}
                  {currentNote === "none" && "Passive inactive / on cooldown."}
                </p>
              </div>
            );
          }

          const isActive =
            Object.values(effectState).some((s) => s?.flags?.[st.label]) ||
            enabled[st.id] === true ||
            enabled[st.label] === true;

          return (
            <div
              key={st.id}
              className={`p-3 border rounded transition ${
                isActive
                  ? "border-genshin-accent bg-genshin-accent-soft/15 shadow-[0_0_0_1px_var(--genshin-accent)]"
                  : "border-theme-border bg-theme-bg-secondary/30 hover:border-theme-border-hover"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-theme-text block truncate">
                      {st.label}
                    </span>
                    {st.conditionTarget === "enemy" && (
                      <span className="text-[8px] font-bold px-1.5 py-0.2 rounded bg-red-500/20 text-red-300 border border-red-500/40">
                        Trigger: Enemy
                      </span>
                    )}
                    {st.effectTarget === "enemy" && (
                      <span className="text-[8px] font-bold px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40">
                        Debuff: Enemy
                      </span>
                    )}
                    {st.duration && (
                      <span className="text-[8px] font-bold px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                        {st.duration}s
                      </span>
                    )}
                  </div>
                  <span className="text-[8.5px] text-theme-text-muted uppercase tracking-wider block truncate mt-0.5">
                    {st.sourceName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !isActive;
                    onToggleAction?.(st.id, next);
                    onToggleAction?.(st.label, next);
                    // Broadcast flag to all relevant effectState rows
                    if (onToggleStateFlag) {
                      Object.keys(effectState).forEach((buffId) => {
                        onToggleStateFlag(buffId, st.label, next);
                      });
                      // Also broadcast to all buffs in buffList
                      buffList.forEach((b) => {
                        onToggleStateFlag(b.id, st.label, next);
                      });
                    }
                  }}
                  className={`shrink-0 text-[9px] font-bold px-2.5 py-1 rounded uppercase tracking-wider transition cursor-pointer border ${
                    isActive
                      ? "bg-genshin-accent text-theme-bg border-genshin-accent"
                      : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover"
                  }`}
                >
                  {isActive ? "ACTIVE" : "INACTIVE"}
                </button>
              </div>
              <p className="text-[9.5px] text-theme-text-muted mt-1 leading-relaxed">
                {st.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
