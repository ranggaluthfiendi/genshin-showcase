import React, { useState, useCallback } from "react";
import type {
  TeamMember,
  ActiveBuff,
  EditableBuff,
  ArtifactSlot,
  WeaponInstance,
  ArtifactInstance,
  BuffTarget,
} from "@/lib/team";
import {
  memberBaseAtk,
  findArtifactSet,
  getFieldType,
  getMemberWeapons,
  getMemberArtifacts,
} from "@/lib/team";

import { getRarityTheme } from "@/lib/rarity";
import { useLanguage } from "@/components/LanguageProvider";
import { CharacterPicker } from "@/components/damage/CharacterPicker";
import { WeaponPicker } from "@/components/damage/WeaponPicker";
import { ConstellationPicker } from "@/components/damage/ConstellationPicker";
import { KitPanel } from "@/components/damage/KitPanel";
import { ArtifactLoadoutSection } from "@/components/damage/ArtifactLoadoutSection";
import { SupportKit } from "@/components/damage/SupportKit";
import { getArtifactSlotIcon } from "@/lib/artifact-builder";
import { ToggleRow, ElementIcon, CrownIcon, GearIcon, CheckIcon, SwordIcon, ShieldIcon } from "@/components/damage/ui";
import { EffectStateControl } from "@/components/damage/EffectStateControl";
import type { EffectRuntimeState } from "@/lib/effect-state";
import type { ArtifactSetInfo } from "@/components/damage/ArtifactSetBuilderModal";
import { CharacterStatEditor } from "@/components/damage/CharacterStatEditor";
import { CharacterActionPanel } from "@/components/damage/CharacterActionPanel";
import { BuffCard } from "@/components/damage/BuffCard";
import { CollapsibleSection } from "@/components/damage/CollapsibleSection";
import { CharacterProgressionEditor, WeaponProgressionEditor } from "@/components/damage/ProgressionEditor";
import { getMaxLevelForAscension } from "@/lib/stat-engine";

interface SupportMemberCardProps {
  index: number;
  /** 0-based position in the members array. Used to derive default On-field/Off-field. */
  supportSlotIndex: number;
  member: TeamMember;
  chars: Array<{
    id: string;
    name: string;
    vision: string;
    nation?: string;
    rarity: number;
    weapon: string;
    icon?: string;
  }>;
  weapons: Array<{
    id: string;
    name: string;
    rarity: number;
    type: string;
    icon: string;
    baseAtk: number;
    statName?: string;
    statValue?: number;
  }>;
  artifacts: ArtifactSetInfo[];
  weaponPassives: Record<string, any>;
  memberBuffList: ActiveBuff[];
  elementIconsMap: Record<string, string>;
  partyTalentMods: { na: number; skill: number; burst: number };
  accent: string;
  resolvedStats?: Record<string, number>;
  onSelectChar: (index: number, name: string) => void;
  onSelectWeapon: (index: number, weaponId: string) => void;
  onRefinement: (index: number, refinement: number) => void;
  onToggleWeaponEffect: (index: number, effectId: string) => void;
  onToggleBuff?: (index: number, buffId: string, enabled: boolean) => void;
  onEffectState?: (index: number, buffId: string, nextState: EffectRuntimeState) => void;
  onUpdateMember: (index: number, patch: Partial<TeamMember>) => void;
  onRemoveMember: (index: number) => void;
  onFieldTypeChange?: (index: number, nextFieldType: "onfield" | "offfield") => void;
  onSetAsDps?: (index: number) => void;
}

export function SupportMemberCard({
  index,
  supportSlotIndex,
  member,
  chars,
  weapons,
  artifacts,
  weaponPassives,
  memberBuffList,
  elementIconsMap,
  partyTalentMods,
  accent,
  resolvedStats,
  onSelectChar,
  onSelectWeapon,
  onRefinement,
  onToggleWeaponEffect,
  onToggleBuff,
  onEffectState,
  onUpdateMember,
  onRemoveMember,
  onFieldTypeChange,
  onSetAsDps,
}: SupportMemberCardProps) {
  const { t } = useLanguage();
  const isCollapsed = member.collapsed !== undefined ? member.collapsed : true;

  // Derive field classification from explicit fieldType with slot fallback
  const fieldType = getFieldType("support", supportSlotIndex, member.fieldType);
  const isOnField = fieldType === "onfield";

  const handleSetCollapsed = useCallback((next: boolean) => {
    onUpdateMember(index, { collapsed: next });
  }, [index, onUpdateMember]);

  const charData = chars.find((c) => c.name === member.charName || c.id === member.charId);
  const weaponData = weapons.find((w) => w.id === member.weaponId);
  const charRarityTheme = getRarityTheme(charData?.rarity ?? 4);
  const weaponRarityTheme = getRarityTheme(weaponData?.rarity ?? 4);

  // Active artifact sets summary
  const artifactCounts: Record<string, number> = {};
  for (const p of member.pieces ?? []) {
    if (p) artifactCounts[p] = (artifactCounts[p] ?? 0) + 1;
  }
  const activeSets = Object.entries(artifactCounts).filter(([, count]) => count >= 2);

  // Highest active constellation
  const activeConsCount = member.cons ? member.cons.filter(Boolean).length : 0;
  const highestCon = member.cons ? member.cons.lastIndexOf(true) + 1 : 0;

  // Active support contributions
  const activeBuffs = (memberBuffList || []).filter((b) => !b.locked && b.scope === "team");

  // Empty slot view
  if (!member.charName) {
    const emptySlotLabel = supportSlotIndex < 3
      ? `Support ${supportSlotIndex + 1}`
      : `Optional Support ${supportSlotIndex - 2}`;
    return (
      <div className="genshin-frame block bg-theme-bg-secondary/40 p-4 border border-dashed border-theme-border hover:border-theme-border-hover transition">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold tracking-wider uppercase text-theme-text-secondary">
              {emptySlotLabel} · {t("support.title")}
            </span>
            {/* Field type badge for empty slot */}
            <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border tracking-wider uppercase ${
              isOnField
                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/40"
                : "bg-slate-500/15 text-slate-400 border-slate-500/40"
            }`}>
              {isOnField ? "On-field" : "Off-field"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRemoveMember(index)}
            className="text-[10px] text-theme-text-muted hover:text-red-400 transition cursor-pointer"
          >
            {t("common.remove")}
          </button>
        </div>
        <CharacterPicker
          label={emptySlotLabel}
          value=""
          characters={chars.map((c) => ({
            id: c.id,
            name: c.name,
            vision: c.vision,
            nation: c.nation || "",
            rarity: c.rarity,
            icon: c.icon || "",
          }))}
          onSelect={(id) => {
            const found = chars.find((c) => c.id === id);
            if (found) {
              onSelectChar(index, found.name);
              handleSetCollapsed(false);
            }
          }}
          accent={accent}
          elementIcons={elementIconsMap}
          placeholder={t("dps.charPlaceholder")}
        />
      </div>
    );
  }

function formatWeaponSecondaryStat(statName?: string, statValue?: number): string | null {
  if (!statName || statValue === undefined || statValue === null || statValue === 0) return null;
  const isPercent = !statName.toLowerCase().includes("mastery") && !statName.toLowerCase().includes("flat");
  return `${statName} ${statValue}${isPercent ? "%" : ""}`;
}

  // COLLAPSED / COMPACT DASHBOARD SUMMARY VIEW
  if (isCollapsed) {
    const statItems = [
      {
        label: "HP",
        value: Math.round(member.stats.hp || resolvedStats?.hp || 0).toLocaleString(),
        highlight: false,
      },
      {
        label: "ATK",
        value: Math.round(member.stats.atk || resolvedStats?.atk || 0).toLocaleString(),
        highlight: false,
      },
      {
        label: "DEF",
        value: Math.round(member.stats.def || resolvedStats?.def || 0).toLocaleString(),
        highlight: false,
      },
      {
        label: "EM",
        value: Math.round(member.stats.em || resolvedStats?.em || 0).toLocaleString(),
        highlight: true,
      },
      {
        label: "CRIT Rate",
        value: `${(member.stats.critRate || resolvedStats?.critRate || 5).toFixed(1)}%`,
        highlight: false,
      },
      {
        label: "CRIT DMG",
        value: `${(member.stats.critDmg || resolvedStats?.critDmg || 50).toFixed(1)}%`,
        highlight: false,
      },
      {
        label: "ER",
        value: `${(member.stats.er || resolvedStats?.er || 100).toFixed(1)}%`,
        highlight: false,
      },
      {
        label: "Base ATK",
        value: Math.round(memberBaseAtk(member)).toLocaleString(),
        highlight: false,
      },
    ];

    return (
      <div
        className="genshin-frame block p-3.5 sm:p-4 border rounded-xl transition hover:border-genshin-gold/60 min-w-0 w-full shadow-sm"
        style={{
          backgroundColor: "rgba(22, 26, 34, 0.85)",
          borderColor: charRarityTheme.cardBorder,
        }}
      >
        {/* ROW 1: Header: Avatar + Identity + Rarity + C# + Lv# + Role Badge + Actions */}
        <div className="flex items-start justify-between gap-2.5 mb-3 min-w-0 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div
              className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-lg shrink-0 overflow-hidden border p-0.5"
              style={{
                borderColor: charRarityTheme.color,
                boxShadow: charRarityTheme.glow,
                backgroundColor: charRarityTheme.bg,
              }}
            >
              {charData?.icon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={charData.icon}
                  alt={member.charName}
                  className="w-full h-full object-cover rounded"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-bold text-lg text-genshin-gold">
                  {member.charName[0]}
                </div>
              )}
              {member.element && (
                <div className="absolute -bottom-1 -right-1 p-0.5 rounded-full bg-theme-bg shadow-md">
                  <ElementIcon
                    element={member.element}
                    icon={elementIconsMap[member.element]}
                    size={14}
                  />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-sm sm:text-base tracking-wide text-theme-text break-words leading-tight" title={member.charName}>
                  {member.charName}
                </span>
                <span
                  className="text-[9px] font-bold px-1.5 py-0.2 rounded border shrink-0"
                  style={{
                    color: charRarityTheme.color,
                    borderColor: charRarityTheme.border,
                    backgroundColor: charRarityTheme.badgeBg,
                  }}
                >
                  {charRarityTheme.name}
                </span>
                {highestCon > 0 ? (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-genshin-purple/20 text-purple-300 border border-purple-500/40 shrink-0">
                    C{highestCon}
                  </span>
                ) : (
                  <span className="text-[9px] text-theme-text-muted shrink-0">C0</span>
                )}
                <span className="text-[10px] text-theme-text-muted font-medium shrink-0">
                  Lv. {member.level ?? 90}/{getMaxLevelForAscension(member.ascension ?? 6, member.level ?? 90)}
                </span>
                {/* Role Badge */}
                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border tracking-wider uppercase shrink-0 ${
                  isOnField
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/40"
                    : "bg-slate-500/15 text-slate-400 border-slate-500/40"
                }`}>
                  {isOnField ? "ON-FIELD" : "OFF-FIELD"}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap justify-end shrink-0">
            {/* Manual Role Selector */}
            <div className="flex items-center rounded-md p-0.5 bg-theme-bg border border-theme-border text-[9px] font-bold tracking-wider uppercase shadow-inner">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFieldTypeChange?.(index, "onfield");
                }}
                className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                  isOnField
                    ? "bg-emerald-500/25 text-emerald-300 border border-emerald-500/50 shadow-sm"
                    : "text-theme-text-muted hover:text-theme-text"
                }`}
                title="Set support as ON-FIELD (Max 3 in team)"
              >
                ON
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFieldTypeChange?.(index, "offfield");
                }}
                className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                  !isOnField
                    ? "bg-slate-600/35 text-slate-200 border border-slate-500/50 shadow-sm"
                    : "text-theme-text-muted hover:text-theme-text"
                }`}
                title="Set support as OFF-FIELD"
              >
                OFF
              </button>
            </div>

            {onSetAsDps && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSetAsDps(index);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase tracking-wider bg-genshin-accent/15 text-genshin-accent border border-genshin-accent/40 hover:bg-genshin-accent/25 rounded transition cursor-pointer"
                title="Promote this character to Main DPS (swap with current DPS)"
                aria-label="Promote to Main DPS"
              >
                <CrownIcon className="w-3 h-3 text-genshin-accent" />
                <span>DPS</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSetCollapsed(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider bg-genshin-gold/20 text-genshin-gold border border-genshin-gold/40 hover:bg-genshin-gold/30 rounded transition cursor-pointer"
              aria-label={t("common.edit")}
            >
              <GearIcon className="w-3 h-3 text-genshin-gold" />
              <span>{t("common.edit")}</span>
            </button>
            <button
              type="button"
              onClick={() => onRemoveMember(index)}
              className="w-7 h-7 flex items-center justify-center text-xs font-bold text-theme-text-muted hover:text-red-400 border border-theme-border hover:border-red-400/50 rounded transition cursor-pointer"
              title={t("common.remove")}
              aria-label={t("common.remove")}
            >
              ✕
            </button>
          </div>
        </div>

        {/* ROW 2 & 3: Weapon Section with Full Name + Structured Base ATK & Secondary Stat */}
        <div className="mb-2.5 p-2 rounded-lg bg-theme-bg/60 border border-theme-border-light/60 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {weaponData?.icon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={weaponData.icon} alt="" className="w-5 h-5 object-contain shrink-0 rounded" />
            ) : (
              <SwordIcon className="w-4 h-4 text-theme-text-muted shrink-0" />
            )}
            <span className="font-bold text-xs text-theme-text break-words leading-tight">
              {weaponData?.name || "No Weapon"}
            </span>
          </div>

          {weaponData && (
            <div className="flex items-center gap-1.5 text-[10px] flex-wrap shrink-0">
              <span className="bg-theme-bg px-1.5 py-0.5 rounded border border-theme-border/60 font-semibold text-theme-text tabular-nums">
                <span className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted mr-1">Base ATK</span>
                {weaponData.baseAtk}
              </span>
              {weaponData.statName && (
                <span className="bg-theme-bg px-1.5 py-0.5 rounded border border-genshin-teal/40 font-semibold text-genshin-teal tabular-nums">
                  <span className="text-[9px] font-bold uppercase tracking-wider opacity-80 mr-1">Secondary</span>
                  {formatWeaponSecondaryStat(weaponData.statName, weaponData.statValue) || weaponData.statName}
                </span>
              )}
              <span className="bg-genshin-accent/15 px-1.5 py-0.5 rounded border border-genshin-accent/40 text-genshin-accent font-bold">
                R{member.refinement ?? 1}
              </span>
            </div>
          )}
        </div>

        {/* ROW 4: Artifact Sets Section (Full Names, No Truncation) */}
        <div className="mb-3 px-2.5 py-1.5 rounded-lg bg-theme-bg/40 border border-theme-border-light/40 flex items-center gap-2 text-xs flex-wrap">
          <span className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted shrink-0">
            Artifacts:
          </span>
          {activeSets.length > 0 ? (
            <span className="font-semibold text-genshin-gold break-words leading-tight">
              {activeSets.map(([sId, count]) => {
                const set = artifacts.find((a) => a.id === sId) || findArtifactSet(sId);
                return `${set?.name ?? sId} (${count >= 4 ? "4pc" : "2pc"})`;
              }).join(" + ")}
            </span>
          ) : (
            <span className="text-theme-text-muted italic text-[11px]">No active artifact set bonus</span>
          )}
        </div>

        {/* ROW 5: Structured Stat Summary 4-Column Grid with Equal Height Cells */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 pt-2 border-t border-theme-border-light/50">
          {statItems.map((item) => (
            <div
              key={item.label}
              className={`px-2 py-1.5 rounded-lg border flex flex-col justify-between min-w-0 h-[46px] ${
                item.highlight
                  ? "bg-genshin-accent/10 border-genshin-accent/30"
                  : "bg-theme-bg/60 border-theme-border-light/60"
              }`}
            >
              <span className="text-[9px] uppercase tracking-wider text-theme-text-muted font-bold truncate leading-none">
                {item.label}
              </span>
              <span
                className={`text-xs font-bold tabular-nums truncate leading-none ${
                  item.highlight ? "text-genshin-accent" : "text-theme-text"
                }`}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {/* ROW 6: Active Buffs Contributed (Wrapped Chips, No Truncation) */}
        {activeBuffs.length > 0 && (
          <div className="mt-2.5 pt-2 border-t border-theme-border-light/50 flex items-center gap-1.5 flex-wrap">
            <span className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted shrink-0">
              {t("support.activeBuffs")}:
            </span>
            {activeBuffs.map((b) => (
              <span
                key={b.id}
                title={b.name}
                className="text-[9px] font-semibold px-2 py-0.5 rounded-md bg-theme-bg/90 border border-theme-border text-genshin-accent break-words leading-tight"
              >
                {b.name}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  // EXPANDED FULL CONFIGURATION VIEW
  return (
    <div
      className="genshin-frame block p-3.5 sm:p-5 border transition min-w-0 w-full"
      style={{
        backgroundColor: "rgba(22, 25, 32, 0.85)",
        borderColor: charRarityTheme.cardBorder,
      }}
    >
      {/* Header bar with character info + Done/Collapse button */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-3 border-b border-theme-border min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded shrink-0 overflow-hidden border p-0.5"
            style={{
              borderColor: charRarityTheme.color,
              backgroundColor: charRarityTheme.bg,
            }}
          >
            {charData?.icon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={charData.icon}
                alt=""
                className="w-full h-full object-cover rounded"
              />
            ) : (
              <span className="font-bold text-xs">{member.charName[0]}</span>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-theme-text">
                {member.charName}
              </span>
              {member.element && (
                <ElementIcon
                  element={member.element}
                  icon={elementIconsMap[member.element]}
                  size={16}
                />
              )}
              <span
                className="text-[9px] font-bold px-1.5 py-0.2 rounded border"
                style={{
                  color: charRarityTheme.color,
                  borderColor: charRarityTheme.border,
                  backgroundColor: charRarityTheme.badgeBg,
                }}
              >
                {charRarityTheme.name}
              </span>
              <span className="text-[10px] text-theme-text-muted">
                {supportSlotIndex < 3 ? `Support ${supportSlotIndex + 1}` : `Optional Support ${supportSlotIndex - 2}`}
              </span>
              {/* Role Badge */}
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border tracking-wider uppercase ${
                isOnField
                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/40"
                  : "bg-slate-500/15 text-slate-400 border-slate-500/40"
              }`}>
                {isOnField ? "ON-FIELD SUPPORT" : "OFF-FIELD SUPPORT"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Manual Role Selector */}
          <div className="flex items-center rounded-md p-0.5 bg-theme-bg border border-theme-border text-[9px] font-bold tracking-wider uppercase shadow-inner">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFieldTypeChange?.(index, "onfield");
              }}
              className={`px-2 py-0.5 rounded transition cursor-pointer ${
                isOnField
                  ? "bg-emerald-500/25 text-emerald-300 border border-emerald-500/50 shadow-sm"
                  : "text-theme-text-muted hover:text-theme-text"
              }`}
              title="Set support as ON-FIELD (Max 3 in team)"
            >
              ON-FIELD
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFieldTypeChange?.(index, "offfield");
              }}
              className={`px-2 py-0.5 rounded transition cursor-pointer ${
                !isOnField
                  ? "bg-slate-600/35 text-slate-200 border border-slate-500/50 shadow-sm"
                  : "text-theme-text-muted hover:text-theme-text"
              }`}
              title="Set support as OFF-FIELD"
            >
              OFF-FIELD
            </button>
          </div>

          {onSetAsDps && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSetAsDps(index);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold uppercase tracking-wider bg-genshin-accent/15 text-genshin-accent border border-genshin-accent/40 hover:bg-genshin-accent/25 rounded transition cursor-pointer"
              title="Promote this character to Main DPS (swap with current DPS)"
              aria-label="Set as Main DPS"
            >
              <CrownIcon className="w-3.5 h-3.5" />
              <span>Set as DPS</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleSetCollapsed(true)}
            className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold uppercase tracking-wider bg-genshin-accent text-theme-bg rounded hover:opacity-90 transition cursor-pointer"
            aria-label={t("common.done")}
          >
            <CheckIcon className="w-3.5 h-3.5" />
            <span>{t("common.done")}</span>
          </button>
          <button
            type="button"
            onClick={() => onRemoveMember(index)}
            className="px-2 py-1 text-xs text-theme-text-muted hover:text-red-400 border border-theme-border hover:border-red-400/50 rounded transition cursor-pointer"
          >
            {t("common.remove")}
          </button>
        </div>
      </div>

      {/* ── Support Character Stats (editable, same as DPS) ── */}
      <CollapsibleSection
        title="Character Stats"
        summary={`HP ${Math.round(member.stats.hp || resolvedStats?.hp || 0).toLocaleString()} · ATK ${Math.round(member.stats.atk || resolvedStats?.atk || 0).toLocaleString()} · EM ${Math.round(member.stats.em || resolvedStats?.em || 0).toLocaleString()} · CR ${(member.stats.critRate || resolvedStats?.critRate || 5).toFixed(1)}% · CD ${(member.stats.critDmg || resolvedStats?.critDmg || 50).toFixed(1)}%`}
        accent={accent}
        className="mb-5"
      >
        <CharacterStatEditor
          columns={2}
          statRaws={member.statRaws ?? {}}
          resolvedStats={resolvedStats}
          onChange={(key, value) => {
            const nextRaws = { ...(member.statRaws ?? {}), [key]: value };
            const num = parseFloat(value) || (resolvedStats ? resolvedStats[key] ?? 0 : 0);
            onUpdateMember(index, {
              statRaws: nextRaws,
              stats: { ...member.stats, [key]: num },
            });
          }}
          charName={member.charName}
          accent={accent}
          baseStats={{
            hp: 12000,
            atk: memberBaseAtk(member),
            def: 750,
            em: 0,
            critRate: 5,
            critDmg: 50,
            er: 100,
          }}
        />
      </CollapsibleSection>

      <CollapsibleSection
        title="Character & Weapons"
        summary={`${member.charName} · ${member.weaponName || 'No weapon'} R${member.refinement ?? 1}${getMemberWeapons(member).length > 1 ? ` (+${getMemberWeapons(member).length - 1} extra)` : ''}`}
        accent={accent}
        className="mb-5"
      >
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4 md:gap-6">
            <CharacterPicker
              label={`Support ${index + 1} Character`}
              value={charData?.id ?? ""}
              characters={chars.map((c) => ({
                id: c.id,
                name: c.name,
                vision: c.vision,
                nation: c.nation || "",
                rarity: c.rarity,
                icon: c.icon || "",
              }))}
              onSelect={(id) => {
                const found = chars.find((c) => c.id === id);
                if (found) onSelectChar(index, found.name);
              }}
              accent={accent}
              elementIcons={elementIconsMap}
              placeholder={t("dps.charPlaceholder")}
            />

            <WeaponPicker
              label="Primary Weapon"
              value={member.weaponId}
              weapons={weapons.map((w) => ({
                id: w.id,
                name: w.name,
                rarity: w.rarity,
                type: w.type,
                icon: w.icon,
                baseAtk: w.baseAtk,
                statName: w.statName,
                statValue: w.statValue,
              }))}
              typeFilter={member.weaponType}
              onSelect={(wid) => onSelectWeapon(index, wid)}
              accent={accent}
              placeholder="Select primary weapon…"
              allowClear
              refinement={member.refinement ?? 1}
              onRefinement={(r) => onRefinement(index, r)}
              weaponEffects={member.weaponEffects}
              onToggleEffect={(effectId) => onToggleWeaponEffect(index, effectId)}
            />
          </div>

          {/* ── Multi-Weapon Subpanel (Additional Weapons) ── */}
          <div className="pt-3 border-t border-theme-border/60">
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-theme-text flex items-center gap-2">
                <SwordIcon className="w-3.5 h-3.5 text-genshin-gold" />
                <span>Additional Active Weapons</span>
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-genshin-gold/20 text-genshin-gold border border-genshin-gold/40">
                  {getMemberWeapons(member).filter((w) => !w.isPrimary && w.enabled).length} active
                </span>
              </span>
            </div>

            {getMemberWeapons(member).filter((w) => !w.isPrimary).length === 0 ? (
              <div className="p-3 rounded-lg border border-dashed border-theme-border bg-theme-bg-secondary/30 flex flex-col items-center justify-center gap-2 text-center">
                <p className="text-[10px] text-theme-text-muted italic max-w-md">
                  No additional weapons active. Stack passives from another weapon (e.g. Freedom-Sworn, Key of Khaj-Nisut, TTDS).
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const current = getMemberWeapons(member);
                    const firstWeapon = weapons[0];
                    const newInst: WeaponInstance = {
                      id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      weaponId: firstWeapon?.id ?? "",
                      weaponName: firstWeapon?.name ?? "",
                      weaponType: firstWeapon?.type,
                      weaponBaseAtk: firstWeapon?.baseAtk,
                      weaponLevel: 90,
                      weaponAscension: 6,
                      refinement: 1,
                      enabled: true,
                      target: "party",
                      weaponEffects: firstWeapon ? weaponPassives[firstWeapon.id]?.effects : undefined,
                      isPrimary: false,
                    };
                    onUpdateMember(index, { weapons: [...current, newInst] });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-genshin-gold/15 hover:bg-genshin-gold/25 text-genshin-gold border border-genshin-gold/50 rounded-lg transition cursor-pointer"
                >
                  <span>+</span>
                  <span>Add Weapon</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {getMemberWeapons(member)
                  .filter((w) => !w.isPrimary)
                  .map((wInst) => {
                    const wData = weapons.find((x) => x.id === wInst.weaponId);
                    return (
                      <div
                        key={wInst.id}
                        className={`p-3 rounded-lg border flex flex-col gap-2.5 transition ${
                          wInst.enabled
                            ? "bg-theme-bg-secondary/60 border-genshin-gold/40"
                            : "bg-theme-bg-secondary/30 border-theme-border opacity-70"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-theme-text">
                              <input
                                type="checkbox"
                                checked={wInst.enabled}
                                onChange={(e) => {
                                  const current = getMemberWeapons(member);
                                  onUpdateMember(index, {
                                    weapons: current.map((x) =>
                                      x.id === wInst.id ? { ...x, enabled: e.target.checked } : x
                                    ),
                                  });
                                }}
                                className="rounded text-genshin-gold focus:ring-0"
                              />
                              <span className="break-words font-semibold">{wData?.name || "Select Weapon"}</span>
                            </label>
                            {wData && (
                              <span className="inline-flex items-center gap-1.5 text-[9px] text-theme-text-muted flex-wrap">
                                <span className="text-theme-text font-bold">Base ATK {wData.baseAtk}</span>
                                {wData.statName && (
                                  <span className="text-genshin-teal font-medium">
                                    · {formatWeaponSecondaryStat(wData.statName, wData.statValue) || wData.statName}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Refinement Selector */}
                            <select
                              value={wInst.refinement}
                              onChange={(e) => {
                                const r = Number(e.target.value);
                                const current = getMemberWeapons(member);
                                onUpdateMember(index, {
                                  weapons: current.map((x) =>
                                    x.id === wInst.id ? { ...x, refinement: r } : x
                                  ),
                                });
                              }}
                              className="px-2 py-0.5 text-[10px] rounded bg-theme-bg border border-theme-border text-theme-text cursor-pointer"
                            >
                              {[1, 2, 3, 4, 5].map((r) => (
                                <option key={r} value={r}>
                                  R{r}
                                </option>
                              ))}
                            </select>

                            {/* Target Selector */}
                            <select
                              value={wInst.target || "party"}
                              onChange={(e) => {
                                const target = e.target.value as BuffTarget;
                                const current = getMemberWeapons(member);
                                onUpdateMember(index, {
                                  weapons: current.map((x) =>
                                    x.id === wInst.id ? { ...x, target } : x
                                  ),
                                });
                              }}
                              className="px-2 py-0.5 text-[10px] rounded bg-theme-bg border border-theme-border text-genshin-accent font-semibold cursor-pointer"
                            >
                              <option value="party">Target: Entire Party</option>
                              <option value="main-dps">Target: Main DPS</option>
                              <option value="self">Target: Self Only</option>
                              <option value="enemy">Target: Enemy Debuff</option>
                            </select>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() => {
                                const current = getMemberWeapons(member);
                                onUpdateMember(index, {
                                  weapons: current.filter((x) => x.id !== wInst.id),
                                });
                              }}
                              className="w-6 h-6 flex items-center justify-center text-xs font-bold text-theme-text-muted hover:text-red-400 border border-theme-border rounded transition cursor-pointer"
                              title="Remove weapon"
                            >
                              ✕
                            </button>
                          </div>
                        </div>

                        {/* Weapon Picker for Additional Weapon */}
                        <div className="w-full">
                          <WeaponPicker
                            label="Additional Weapon"
                            value={wInst.weaponId}
                            weapons={weapons.map((w) => ({
                              id: w.id,
                              name: w.name,
                              rarity: w.rarity,
                              type: w.type,
                              icon: w.icon,
                              baseAtk: w.baseAtk,
                              statName: w.statName,
                              statValue: w.statValue,
                            }))}
                            typeFilter={member.weaponType}
                            onSelect={(wid) => {
                              const found = weapons.find((x) => x.id === wid);
                              const current = getMemberWeapons(member);
                              onUpdateMember(index, {
                                weapons: current.map((x) =>
                                  x.id === wInst.id
                                    ? {
                                        ...x,
                                        weaponId: wid,
                                        weaponName: found?.name,
                                        weaponBaseAtk: found?.baseAtk,
                                        weaponType: found?.type,
                                        weaponEffects: weaponPassives[wid]?.effects,
                                      }
                                    : x
                                ),
                              });
                            }}
                            accent={accent}
                            placeholder="Select additional weapon…"
                            allowClear
                            refinement={wInst.refinement}
                            onRefinement={(r) => {
                              const current = getMemberWeapons(member);
                              onUpdateMember(index, {
                                weapons: current.map((x) =>
                                  x.id === wInst.id ? { ...x, refinement: r } : x
                                ),
                              });
                            }}
                            weaponEffects={wInst.weaponEffects}
                            onToggleEffect={(effectId) => {
                              const buffId = `weaponfx-${wInst.id}-${effectId}`;
                              onToggleBuff?.(index, buffId, member.enabled[buffId] === false);
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}

                {/* Additional Weapon Add Button below existing cards */}
                <button
                  type="button"
                  onClick={() => {
                    const current = getMemberWeapons(member);
                    const firstWeapon = weapons[0];
                    const newInst: WeaponInstance = {
                      id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      weaponId: firstWeapon?.id ?? "",
                      weaponName: firstWeapon?.name ?? "",
                      weaponType: firstWeapon?.type,
                      weaponBaseAtk: firstWeapon?.baseAtk,
                      weaponLevel: 90,
                      weaponAscension: 6,
                      refinement: 1,
                      enabled: true,
                      target: "party",
                      weaponEffects: firstWeapon ? weaponPassives[firstWeapon.id]?.effects : undefined,
                      isPrimary: false,
                    };
                    onUpdateMember(index, { weapons: [...current, newInst] });
                  }}
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-genshin-gold/10 hover:bg-genshin-gold/20 text-genshin-gold border border-dashed border-genshin-gold/40 hover:border-genshin-gold rounded-lg transition cursor-pointer mt-2"
                >
                  <span>+</span>
                  <span>Add Weapon</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </CollapsibleSection>

      {/* ── Progression: Character Level, Ascension, Talents & Weapon Progression ── */}
      <CollapsibleSection
        title="Progression & Talents"
        summary={`Lv. ${member.level ?? 90}/${getMaxLevelForAscension(member.ascension ?? 6)} · C${highestCon} · Weapon Lv. ${member.weaponLevel ?? 90} R${member.refinement ?? 1}`}
        accent={accent}
        className="mb-5"
      >
        <div className="space-y-4">
          <CharacterProgressionEditor
            charName={member.charName}
            level={member.level ?? 90}
            ascension={member.ascension ?? 6}
            onLevelChange={(level, ascension) => onUpdateMember(index, { level, ascension })}
            onAscensionChange={(ascension) => onUpdateMember(index, { ascension })}
            talentLevels={member.talentLevels ?? { na: 10, skill: 10, burst: 10 }}
            onTalentLevelsChange={(talentLevels) => onUpdateMember(index, { talentLevels })}
            cons={member.cons}
            onConsChange={(cons) => onUpdateMember(index, { cons })}
            accent={accent}
          />

          {weaponData && (
            <WeaponProgressionEditor
              weaponName={weaponData.name}
              rarity={weaponData.rarity}
              level={member.weaponLevel ?? 90}
              ascension={member.weaponAscension ?? 6}
              refinement={member.refinement ?? 1}
              onLevelChange={(weaponLevel, weaponAscension) => onUpdateMember(index, { weaponLevel, weaponAscension })}
              onAscensionChange={(weaponAscension) => onUpdateMember(index, { weaponAscension })}
              onRefinementChange={(refinement) => onRefinement(index, refinement)}
              accent={accent}
            />
          )}
        </div>
      </CollapsibleSection>

      {/* Combat Actions & States for Support */}
      <CollapsibleSection
        title="Combat Actions & States"
        summary="Skill, Nightsoul, Shield & Low HP assumptions"
        accent={accent}
        className="mb-5"
      >
        <CharacterActionPanel
          charName={member.charName}
          vision={member.element}
          isMainDps={false}
          buffList={memberBuffList}
          effectState={member.effectState}
          onToggleStateFlag={(buffId, flag, active) => {
            if (onEffectState) {
              const current = member.effectState?.[buffId] ?? { stacks: 0, flags: {} };
              onEffectState(index, buffId, {
                ...current,
                flags: { ...(current.flags ?? {}), [flag]: active },
              });
            }
          }}
          enabled={member.enabled}
          onToggleAction={(actId, next) => {
            if (onToggleBuff) onToggleBuff(index, actId, next);
          }}
          accent={accent}
        />
      </CollapsibleSection>

      {/* Full Kit Descriptions for Support */}
      <CollapsibleSection
        title={`${member.charName} Kit`}
        summary="talents · damage · full kit"
        accent={accent}
        className="mb-5"
      >
        <KitPanel
          charName={member.charName}
          accent={accent}
          title={`${member.charName} ${t("support.kit")}`}
        />
      </CollapsibleSection>

      {/* Support Artifacts (5 slots + Multi-Artifact set builder) */}
      <CollapsibleSection
        title="Artifacts & Sets"
        summary={`${activeSets.map(([id, count]) => `${findArtifactSet(id)?.name ?? id} ${count >= 4 ? '4pc' : '2pc'}`).join(' · ') || 'No set'}${getMemberArtifacts(member).length > 0 ? ` (+${getMemberArtifacts(member).length} additional)` : ''}`}
        accent={accent}
        className="mb-5"
      >
        <div className="space-y-4">
          <ArtifactLoadoutSection
            title={`${member.charName}'s Primary Artifacts (5 Slots)`}
            pieces={member.pieces ?? ["", "", "", "", ""]}
            onChangePieces={(next) => onUpdateMember(index, { pieces: next })}
            artifacts={artifacts}
            accent={accent}
          />

          {/* ── Multi-Artifact Subpanel (Additional Sets) ── */}
          <div className="pt-3 border-t border-theme-border/60">
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-theme-text flex items-center gap-2">
                <ShieldIcon className="w-3.5 h-3.5 text-genshin-accent" />
                <span>Additional Artifact Set Configurations</span>
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-genshin-accent/20 text-genshin-accent border border-genshin-accent/40">
                  {getMemberArtifacts(member).filter((a) => a.enabled).length} active
                </span>
              </span>
            </div>

            {getMemberArtifacts(member).length === 0 ? (
              <div className="p-3 rounded-lg border border-dashed border-theme-border bg-theme-bg-secondary/30 flex flex-col items-center justify-center gap-2 text-center">
                <p className="text-[10px] text-theme-text-muted italic max-w-md">
                  No additional artifact configurations active. Add another artifact set (e.g. Noblesse Oblige 4pc, Tenacity of the Millelith 4pc, Crimson Witch 2pc) to stack bonus effects.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const current = getMemberArtifacts(member);
                    const firstSet = artifacts[0] || { id: "noblesse_oblige", name: "Noblesse Oblige" };
                    const newInst: ArtifactInstance = {
                      id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      setId: firstSet.id,
                      setName: firstSet.name,
                      bonus: "4pc",
                      enabled: true,
                      target: "party",
                      isPrimary: false,
                    };
                    onUpdateMember(index, { artifactList: [...current, newInst] });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-genshin-accent/15 hover:bg-genshin-accent/25 text-genshin-accent border border-genshin-accent/50 rounded-lg transition cursor-pointer"
                >
                  <span>+</span>
                  <span>Add Artifact Set</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {getMemberArtifacts(member).map((artInst) => {
                  const setDef = findArtifactSet(artInst.setId);
                  return (
                    <div
                      key={artInst.id}
                      className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2.5 transition ${
                        artInst.enabled
                          ? "bg-theme-bg-secondary/60 border-genshin-accent/40"
                          : "bg-theme-bg-secondary/30 border-theme-border opacity-70"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-theme-text">
                          <input
                            type="checkbox"
                            checked={artInst.enabled}
                            onChange={(e) => {
                              const current = getMemberArtifacts(member);
                              onUpdateMember(index, {
                                artifactList: current.map((x) =>
                                  x.id === artInst.id ? { ...x, enabled: e.target.checked } : x
                                ),
                              });
                            }}
                            className="rounded text-genshin-accent focus:ring-0"
                          />
                          <span className="break-words font-semibold text-theme-text">{artInst.setName || setDef?.name || artInst.setId}</span>
                        </label>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Artifact Set Selector */}
                        <select
                          value={artInst.setId}
                          onChange={(e) => {
                            const setId = e.target.value;
                            const found = artifacts.find((x) => x.id === setId) || findArtifactSet(setId);
                            const current = getMemberArtifacts(member);
                            onUpdateMember(index, {
                              artifactList: current.map((x) =>
                                x.id === artInst.id ? { ...x, setId, setName: found?.name } : x
                              ),
                            });
                          }}
                          className="px-2 py-0.5 text-[10px] rounded bg-theme-bg border border-theme-border text-theme-text cursor-pointer font-medium"
                        >
                          {artifacts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>

                        {/* 2pc / 4pc Tier Selector */}
                        <div className="flex items-center rounded p-0.5 bg-theme-bg border border-theme-border text-[9px] font-bold">
                          <button
                            type="button"
                            onClick={() => {
                              const current = getMemberArtifacts(member);
                              onUpdateMember(index, {
                                artifactList: current.map((x) =>
                                  x.id === artInst.id ? { ...x, bonus: "2pc" } : x
                                ),
                              });
                            }}
                            className={`px-1.5 py-0.5 rounded cursor-pointer ${
                              artInst.bonus === "2pc"
                                ? "bg-genshin-gold/25 text-genshin-gold font-black"
                                : "text-theme-text-muted hover:text-theme-text"
                            }`}
                          >
                            2pc
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const current = getMemberArtifacts(member);
                              onUpdateMember(index, {
                                artifactList: current.map((x) =>
                                  x.id === artInst.id ? { ...x, bonus: "4pc" } : x
                                ),
                              });
                            }}
                            className={`px-1.5 py-0.5 rounded cursor-pointer ${
                              artInst.bonus === "4pc"
                                ? "bg-genshin-gold/25 text-genshin-gold font-black"
                                : "text-theme-text-muted hover:text-theme-text"
                            }`}
                          >
                            4pc
                          </button>
                        </div>

                        {/* Target Selector */}
                        <select
                          value={artInst.target || "party"}
                          onChange={(e) => {
                            const target = e.target.value as BuffTarget;
                            const current = getMemberArtifacts(member);
                            onUpdateMember(index, {
                              artifactList: current.map((x) =>
                                x.id === artInst.id ? { ...x, target } : x
                              ),
                            });
                          }}
                          className="px-2 py-0.5 text-[10px] rounded bg-theme-bg border border-theme-border text-genshin-accent font-semibold cursor-pointer"
                        >
                          <option value="party">Target: Party</option>
                          <option value="main-dps">Target: Main DPS</option>
                          <option value="self">Target: Self</option>
                          <option value="enemy">Target: Enemy Debuff</option>
                        </select>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => {
                            const current = getMemberArtifacts(member);
                            onUpdateMember(index, {
                              artifactList: current.filter((x) => x.id !== artInst.id),
                            });
                          }}
                          className="w-6 h-6 flex items-center justify-center text-xs font-bold text-theme-text-muted hover:text-red-400 border border-theme-border rounded transition cursor-pointer"
                          title="Remove artifact set"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Additional Artifact Set Add Button below existing cards */}
                <button
                  type="button"
                  onClick={() => {
                    const current = getMemberArtifacts(member);
                    const firstSet = artifacts[0] || { id: "noblesse_oblige", name: "Noblesse Oblige" };
                    const newInst: ArtifactInstance = {
                      id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      setId: firstSet.id,
                      setName: firstSet.name,
                      bonus: "4pc",
                      enabled: true,
                      target: "party",
                      isPrimary: false,
                    };
                    onUpdateMember(index, { artifactList: [...current, newInst] });
                  }}
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-genshin-accent/10 hover:bg-genshin-accent/20 text-genshin-accent border border-dashed border-genshin-accent/40 hover:border-genshin-accent rounded-lg transition cursor-pointer mt-2"
                >
                  <span>+</span>
                  <span>Add Artifact Set</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </CollapsibleSection>

      {/* Support Buffs & Effect Activation (Symmetric to Main DPS) */}
      {memberBuffList && memberBuffList.length > 0 && (
        <CollapsibleSection
          title="Buffs & Effects"
          summary={`${memberBuffList.filter((b) => !b.locked).length}/${memberBuffList.length} active`}
          accent={accent}
          className="mb-5"
        >
          <div className="genshin-frame block bg-theme-bg-secondary/50 p-4">
            <p className="text-[10px] text-theme-text-muted mb-3">
              Toggle weapon passives, artifact set effects (e.g. Cinder City 4pc, Noblesse, Tenacity), and kit passives.
              Multiple stats from the same passive are unified with prominent stat chips and single descriptions.
            </p>
            <div className="space-y-3">
              {memberBuffList.map((b) => (
                <BuffCard
                  key={b.id}
                  buff={b}
                  state={member.effectState?.[b.id]}
                  onToggle={(on) => onToggleBuff?.(index, b.id, on)}
                  onState={(buffId, next) => onEffectState?.(index, buffId, next)}
                  accent={accent}
                  sourceLabel={member.charName}
                />
              ))}
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* Support Kit & Live Preview */}
      <CollapsibleSection
        title="Kit & Live Preview"
        summary={`${member.charName}'s damage sources`}
        accent={accent}
      >
        <SupportKit
          member={member}
          buffs={memberBuffList}
          extraLevels={partyTalentMods}
          accent={accent}
          roleLabel={member.charName}
        />
      </CollapsibleSection>
    </div>
  );
}
