"use client";

import React, { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  SHOWCASE_BOSSES,
  WORLD_LEVELS,
  COOP_HP_MULT,
  showcaseDamage,
  requiredStats,
  formatNum,
  FOOD_BUFFS,
  aggregateBuffsFromDefs,
  type BuffDef,
  type DamageSource,
  type DamageSourceKey,
  type ShowcaseBoss,
  type ShowcaseBossState,
  type EnemyState,
  type FoodCat,
} from "@/lib/damage";
import {
  getAvailableReactions,
  getReactionById,
  getReactionTriggers,
  REACTION_REGISTRY,
  type AuraType,
  type ElementType,
  type ReactionScenario,
} from "@/lib/reactions";
import {
  BUFF_CATALOG,
  BUFF_FIELDS,
  SUPPORT_KITS,
  calculateWeaponStatScaling,
  createTransferredBuff,
  activeResonances,
  addBuff as mergeBuffValues,
  aggregateTeam,
  buffFromCatalog,
  emptyBuff,
  memberBuffs,
  kitProcSources,
  memberBaseAtk,
  findArtifactSet,
  weaponPassiveFor,
  weaponPassiveValueAt,
  findDefaultWeapon,
  registerArtifactEffects,
  getFieldType,
  getOnFieldSupportCount,
  canSetOnFieldSupport,
  setSupportFieldType,
  MAX_ONFIELD_SUPPORTS,
  type TeamMember,
  type TeamMemberStats,
  type ActiveBuff,
  type EditableBuff,
  type BuffScope,
  type ArtifactSlot,
  type TransferredBuff,
  type FieldType,
} from "@/lib/team";
import {
  resolveCharacterStats,
  normalizeAscensionStatName,
  getBaseTalentLevelCap,
  getMaxLevelForAscension,
  getValidAscension,
  type CharacterStats,
} from "@/lib/stat-engine";
import {
  CharacterProgressionEditor,
  WeaponProgressionEditor,
} from "@/components/damage/ProgressionEditor";
import {
  Panel,
  SectionTitle,
  Field,
  Chip,
  ToggleRow,
  StatBox,
  MitigationRow,
  ACCENTS,
  SwordIcon,
  BoltIcon,
  StarIcon,
  CrosshairIcon,
  ShieldIcon,
  FlameIcon,
  PlusIcon,
  XIcon,
  ElementIcon,
  SparklesIcon,
} from "@/components/damage/ui";
import { CharacterPicker } from "@/components/damage/CharacterPicker";
import { WeaponPicker } from "@/components/damage/WeaponPicker";
import { ArtifactPicker } from "@/components/damage/ArtifactPicker";
import { ArtifactLoadoutSection } from "@/components/damage/ArtifactLoadoutSection";
import { TalentSourcesPicker } from "@/components/damage/TalentSourcesPicker";
import { SupportKit } from "@/components/damage/SupportKit";
import { ConstellationPicker } from "@/components/damage/ConstellationPicker";
import { CustomStatsEditor } from "@/components/damage/CustomStatsEditor";
import { KitPanel } from "@/components/damage/KitPanel";
import { FoodIcon } from "@/components/damage/FoodIcon";
import { FoodPicker } from "@/components/damage/FoodPicker";
import { BossPicker } from "@/components/damage/BossPicker";
import { EffectStateControl } from "@/components/damage/EffectStateControl";
import { SupportMemberCard } from "@/components/damage/SupportMemberCard";
import { ShowcaseManagerModal } from "@/components/damage/ShowcaseManagerModal";
import { CollapsibleSection } from "@/components/damage/CollapsibleSection";
import { CharacterStatEditor } from "@/components/damage/CharacterStatEditor";
import { CharacterActionPanel } from "@/components/damage/CharacterActionPanel";
import { BuffCard } from "@/components/damage/BuffCard";
import { useLanguage } from "@/components/LanguageProvider";
import {
  saveActiveShowcaseState,
  getActiveShowcaseState,
  type SavedShowcase,
} from "@/lib/showcase-storage";
import type { EffectRuntimeState } from "@/lib/effect-state";
import type { AggregatedBuffs } from "@/lib/damage";
import type { Effect } from "@/lib/effects";

type WeaponPassiveEntry = {
  weaponId: string;
  weaponName: string;
  effectName: string;
  effectDescription: string;
  lore?: string;
  effects: Effect[];
  parseStatus: string;
};

type GenshinCharacter = {
  name: string;
  id: string;
  vision: string;
  weapon: string;
  nation: string;
  rarity: number;
  portrait: string;
  icon: string;
  stats?: { atk: number; hp: number; def: number };
};

type Weapon = {
  id: string;
  name: string;
  rarity: number;
  type: string;
  icon: string;
  baseAtk: number;
  statName?: string;
  statValue?: number;
};

type PickerArtifact = {
  id: string;
  name: string;
  rarity: number;
  icon: string;
  iconFlower: string;
  iconPlume: string;
  iconSands: string;
  iconGoblet: string;
  iconCirclet: string;
  effect2Pc: string;
  effect4Pc: string;
};

type ElementEntry = { name: string; icon: string; color: string };

const EMPTY_MEMBER = (id: string): TeamMember => ({
  id,
  charId: "",
  charName: "",
  element: "",
  weaponType: "",
  weaponId: "",
  weaponName: "",
  weaponBaseAtk: 0,
  refinement: 1,
  baseAtk: 0,
  cons: [false, false, false, false, false, false],
  pieces: ["", "", "", "", ""],
  artifacts: [],
  stats: {
    atk: 0, hp: 0, em: 0, def: 0, er: 100, critRate: 5, critDmg: 50,
    dmgBonus: 0, dmgBonusPhys: 0,
    atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
    dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
    dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
    dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0,
    dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0,
    resShred: 0, resShredPhys: 0, defShred: 0,
    shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
  },
  enabled: {},
  buffs: [],
  weaponEffects: undefined,
  effectState: undefined,
});

/** The five artifact piece slots, in order. */
const PIECE_LABELS = ["Flower", "Plume", "Sands", "Goblet", "Circlet"];

/** One labelled stat tile in the Final Stats breakdown. */
function StatCell({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border border-genshin-frame-border/40 px-3 py-2">
      <span className="text-[9px] tracking-widest uppercase text-theme-text-muted">{label}</span>
      <span className="text-xs font-bold tabular-nums" style={{ color: accent }}>
        {value}
      </span>
    </div>
  );
}

/* ---- Full character stat registry (input panel + Final Stats share this) ---- */

type DpsStatField = { key: string; label: string; unit?: string };
type DpsStatGroup = { group: string; fields: DpsStatField[] };

const DPS_STAT_GROUPS: DpsStatGroup[] = [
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
      { key: "incomingHealing", label: "Incoming Healing", unit: "%" },
      { key: "shieldStrength", label: "Shield Strength", unit: "%" },
    ],
  },
  {
    group: "Elemental DMG Bonus",
    fields: [
      { key: "dmgBonusPyro", label: "Pyro DMG Bonus", unit: "%" },
      { key: "dmgBonusHydro", label: "Hydro DMG Bonus", unit: "%" },
      { key: "dmgBonusCryo", label: "Cryo DMG Bonus", unit: "%" },
      { key: "dmgBonusElectro", label: "Electro DMG Bonus", unit: "%" },
      { key: "dmgBonusAnemo", label: "Anemo DMG Bonus", unit: "%" },
      { key: "dmgBonusGeo", label: "Geo DMG Bonus", unit: "%" },
      { key: "dmgBonusDendro", label: "Dendro DMG Bonus", unit: "%" },
      { key: "dmgBonusPhys", label: "Physical DMG Bonus", unit: "%" },
      { key: "dmgBonus", label: "All DMG Bonus", unit: "%" },
    ],
  },
  {
    group: "Talent & Reaction DMG Bonus",
    fields: [
      { key: "dmgBonusNa", label: "Normal Attack DMG Bonus", unit: "%" },
      { key: "dmgBonusCa", label: "Charged Attack DMG Bonus", unit: "%" },
      { key: "dmgBonusPlunge", label: "Plunging Attack DMG Bonus", unit: "%" },
      { key: "dmgBonusSkill", label: "Elemental Skill DMG Bonus", unit: "%" },
      { key: "dmgBonusBurst", label: "Elemental Burst DMG Bonus", unit: "%" },
      { key: "reactionBonus", label: "Reaction DMG Bonus", unit: "%" },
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

const STAT_GROUP_ICONS: Record<string, ReactNode> = {
  atk: <SwordIcon />,
  hp: <StarIcon />,
  def: <ShieldIcon />,
  em: <FlameIcon />,
  atkPct: <SwordIcon />,
  atkFlat: <SwordIcon />,
  defPct: <ShieldIcon />,
  defFlat: <ShieldIcon />,
  hpPct: <StarIcon />,
  hpFlat: <StarIcon />,
  er: <BoltIcon />,
  critRate: <CrosshairIcon />,
  critDmg: <CrosshairIcon />,
  dmgBonus: <FlameIcon />,
  dmgBonusPhys: <FlameIcon />,
  dmgBonusPyro: <FlameIcon />,
  dmgBonusHydro: <FlameIcon />,
  dmgBonusElectro: <FlameIcon />,
  dmgBonusCryo: <FlameIcon />,
  dmgBonusAnemo: <FlameIcon />,
  dmgBonusGeo: <FlameIcon />,
  dmgBonusDendro: <FlameIcon />,
  dmgBonusNa: <SwordIcon />,
  dmgBonusCa: <SwordIcon />,
  dmgBonusPlunge: <SwordIcon />,
  dmgBonusSkill: <FlameIcon />,
  dmgBonusBurst: <FlameIcon />,
  reactionBonus: <FlameIcon />,
  resShred: <ShieldIcon />,
  resShredPhys: <ShieldIcon />,
  defShred: <ShieldIcon />,
  shieldStrength: <ShieldIcon />,
  healingBonus: <StarIcon />,
  incomingHealing: <StarIcon />,
};

/** One editable stat row in the Character Stats registry. */
function StatInputRow({
  icon,
  label,
  value,
  onChange,
  unit,
  accent,
  onClick,
  isScaleStat,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit?: string;
  accent?: string;
  onClick?: () => void;
  isScaleStat?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-2 px-2.5 py-2 border bg-theme-bg-secondary/40 ${
        onClick ? "cursor-pointer transition-colors" : ""
      } ${
        isScaleStat
          ? "border-genshin-accent bg-genshin-accent-soft/10"
          : "border-theme-border hover:border-theme-border-hover"
      }`}
    >
      <span
        className="shrink-0 text-theme-text-muted"
        style={accent ? { color: accent } : isScaleStat ? { color: ACCENTS.gold } : undefined}
      >
        {icon}
      </span>
      <span
        className="shrink-0 text-[9px] tracking-widest uppercase min-w-0 truncate"
        style={isScaleStat ? { color: ACCENTS.gold } : { color: "var(--theme-text-muted)" }}
      >
        {isScaleStat ? "★ " : ""}{label}
      </span>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="ml-auto w-16 min-w-0 bg-transparent text-right text-sm font-bold tabular-nums outline-none text-theme-text"
        style={isScaleStat ? { color: ACCENTS.gold } : undefined}
      />
      {unit && <span className="shrink-0 text-[9px] text-theme-text-muted w-4 text-right">{unit}</span>}
    </div>
  );
}

/** Full derived value for a stat key: user-registered base + buff stack. */
function deriveStat(raws: Record<string, string>, b: AggregatedBuffs, key: string): number {
  const base = parseFloat(raws[key] ?? "") || 0;
  switch (key) {
    case "atk":
      return base * (1 + (b.atkPct ?? 0) / 100) + (b.atkFlat ?? 0);
    case "def":
      return base * (1 + (b.defPct ?? 0) / 100) + (b.defFlat ?? 0);
    case "hp":
      return base * (1 + (b.hpPct ?? 0) / 100) + (b.hpFlat ?? 0);
    case "em":
      return base + (b.em ?? 0);
    case "er":
      return base + (b.er ?? 0);
    case "critRate":
      return base + (b.critRate ?? 0);
    case "critDmg":
      return base + (b.critDmg ?? 0);
    case "dmgBonus":
      return base + (b.dmgBonus ?? 0);
    case "dmgBonusPhys":
      return base + (b.dmgBonusPhys ?? 0);
    case "dmgBonusPyro":
      return base + (b.dmgBonusPyro ?? 0);
    case "dmgBonusHydro":
      return base + (b.dmgBonusHydro ?? 0);
    case "dmgBonusCryo":
      return base + (b.dmgBonusCryo ?? 0);
    case "dmgBonusElectro":
      return base + (b.dmgBonusElectro ?? 0);
    case "dmgBonusAnemo":
      return base + (b.dmgBonusAnemo ?? 0);
    case "dmgBonusGeo":
      return base + (b.dmgBonusGeo ?? 0);
    case "dmgBonusDendro":
      return base + (b.dmgBonusDendro ?? 0);
    case "resShred":
      return base + (b.resShred ?? 0);
    case "resShredPhys":
      return base + (b.resShredPhys ?? 0);
    case "defShred":
      return base + (b.defShred ?? 0);
    default:
      return base;
  }
}

/** Labels for the net-buff summary (AggregatedBuffs keys → human name). */
const BUFF_AGG_LABELS: [keyof AggregatedBuffs, string][] = [
  ["atkFlat", "Flat ATK"],
  ["atkPct", "ATK%"],
  ["defPct", "DEF%"],
  ["defFlat", "Flat DEF"],
  ["hpPct", "HP%"],
  ["hpFlat", "Flat HP"],
  ["em", "EM"],
  ["er", "ER"],
  ["critRate", "Crit Rate"],
  ["critDmg", "Crit DMG"],
  ["dmgBonus", "All DMG"],
  ["dmgBonusPhys", "Physical DMG"],
  ["dmgBonusPyro", "Pyro DMG"],
  ["dmgBonusHydro", "Hydro DMG"],
  ["dmgBonusCryo", "Cryo DMG"],
  ["dmgBonusElectro", "Electro DMG"],
  ["dmgBonusAnemo", "Anemo DMG"],
  ["dmgBonusGeo", "Geo DMG"],
  ["dmgBonusDendro", "Dendro DMG"],
  ["resShred", "RES Shred"],
  ["resShredPhys", "Phys RES Shred"],
  ["defShred", "DEF Shred"],
];

/** How many cons are on (for display, e.g. "C3"). */
export function consCount(m: TeamMember): number {
  return m.cons.filter(Boolean).length;
}

/** Human readout of a buff value (used in breakdowns). */
export function buffDesc(
  b: ActiveBuff | EditableBuff
): string {
  const v = b.value;
  const parts: string[] = [];
  if (v.atkFlat) parts.push(`+${formatNum(v.atkFlat)} flat ATK`);
  if (v.atkPct) parts.push(`+${formatNum(v.atkPct)}% ATK`);
  if (v.dmgBonus) parts.push(`+${formatNum(v.dmgBonus)}% DMG`);
  if (v.dmgBonusPhys) parts.push(`+${formatNum(v.dmgBonusPhys)}% Phys DMG`);
  if (v.resShred) parts.push(`−${formatNum(v.resShred)}% RES`);
  if (v.resShredPhys) parts.push(`−${formatNum(v.resShredPhys)}% Phys RES`);
  if (v.critRate) parts.push(`+${formatNum(v.critRate)}% CR`);
  if (v.critDmg) parts.push(`+${formatNum(v.critDmg)}% CDMG`);
  if (v.em) parts.push(`+${formatNum(v.em)} EM`);
  if (v.er) parts.push(`+${formatNum(v.er)}% ER`);
  if (v.defPct) parts.push(`+${formatNum(v.defPct)}% DEF`);
  if (v.defFlat) parts.push(`+${formatNum(v.defFlat)} flat DEF`);
  if (v.hpPct) parts.push(`+${formatNum(v.hpPct)}% HP`);
  if (v.hpFlat) parts.push(`+${formatNum(v.hpFlat)} flat HP`);
  if (v.defShred) parts.push(`−${formatNum(v.defShred)}% DEF`);
  return parts.length > 0 ? parts.join(" · ") : (b.desc ?? "Custom buff");
}

/** Weapons-picker passive props — full in-game passive + the value at the
 *  current refinement (resolved by the same engine that feeds the calc, so
 *  the UI shows exactly what the numbers use). */
function weaponPassiveProps(
  weaponId: string,
  refinement: number,
  weaponPassives: Record<string, WeaponPassiveEntry> = {}
) {
  const info = weaponPassiveFor(weaponId);
  const current = weaponPassiveValueAt(weaponId, refinement);
  const hasValue = current && Object.values(current).some((v) => v);
  /* genshin-db full passive description + flavor/lore, superseding the
     curated table so non-curated weapons (A Thousand Blazing Suns…) still
     show their complete passive text. */
  const wp = weaponPassives[weaponId];
  return {
    passiveName: wp?.effectName ?? info?.passiveName,
    passiveText: wp?.effectDescription ?? info?.passiveText,
    passiveLore: wp?.lore,
    passiveCurrent: hasValue
      ? `R${refinement} → ${buffDesc({ value: current!, desc: "" } as ActiveBuff)}`
      : undefined,
  };
}

export default function ShowcaseTab() {
  /* ---- shared rosters (auto-update from the live APIs) ---- */
  const [chars, setChars] = useState<GenshinCharacter[]>([]);
  const [weapons, setWeapons] = useState<Weapon[]>([]);
  const [artifacts, setArtifacts] = useState<PickerArtifact[]>([]);
  const [elements, setElements] = useState<ElementEntry[]>([]);
  const [foods, setFoods] = useState<BuffDef[]>(FOOD_BUFFS);
  const [weaponPassives, setWeaponPassives] = useState<Record<string, WeaponPassiveEntry>>({});
  const [rosterError, setRosterError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/characters").then((r) => r.json()),
      fetch("/api/weapons").then((r) => r.json()),
      fetch("/api/artifacts").then((r) => r.json()),
      fetch("/api/elements").then((r) => r.json()),
      fetch("/api/foods").then((r) => r.json()),
      fetch("/api/weapon-passives").then((r) => r.json()).catch(() => ({ data: {} })),
    ])
      .then(([c, w, a, e, f, wp]) => {
        if (!active) return;
        setChars(c.data ?? []);
        setWeapons(w.data ?? []);
        setArtifacts(a.data ?? []);
        setElements(e.data ?? []);
        if (Array.isArray(f.data) && f.data.length > 0) setFoods(f.data);
        if (wp.data && typeof wp.data === "object") setWeaponPassives(wp.data);
        if (Array.isArray(a.data)) {
          registerArtifactEffects(
            (a.data as PickerArtifact[]).map((x) => ({
              id: x.id,
              name: x.name,
              effect2Pc: x.effect2Pc ?? "",
              effect4Pc: x.effect4Pc ?? "",
            }))
          );
        }
        const errs = [c.error, w.error, a.error, e.error, f.error].filter(Boolean);
        if (errs.length) setRosterError(errs.join(" · "));
      })
      .catch((err) => {
        if (active) setRosterError(err instanceof Error ? err.message : "failed");
      });
    return () => {
      active = false;
    };
  }, []);

  const elementIcon = (name: string) =>
    elements.find((e) => e.name === name)?.icon ?? "";

  const elementIconsMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const e of elements) m[e.name] = e.icon;
    return m;
  }, [elements]);

/* ---- main DPS ---- */
  const [mainChar, setMainChar] = useState("");
  const [mainWeaponId, setMainWeaponId] = useState("");
  const [mainWeaponRefine, setMainWeaponRefine] = useState(1);
  const [mainUseAscStat, setMainUseAscStat] = useState(true);
  const [statRaws, setStatRaws] = useState<Record<string, string>>({
    atk: "",
    atkPct: "",
    atkFlat: "",
    def: "",
    defPct: "",
    defFlat: "",
    hp: "",
    hpPct: "",
    hpFlat: "",
    em: "",
    er: "100",
    critRate: "5",
    critDmg: "50",
    dmgBonus: "",
    dmgBonusPhys: "",
    dmgBonusPyro: "",
    dmgBonusHydro: "",
    dmgBonusCryo: "",
    dmgBonusElectro: "",
    dmgBonusAnemo: "",
    dmgBonusGeo: "",
    dmgBonusDendro: "",
    dmgBonusNa: "",
    dmgBonusCa: "",
    dmgBonusPlunge: "",
    dmgBonusSkill: "",
    dmgBonusBurst: "",
    reactionBonus: "",
    resShred: "",
    resShredPhys: "",
    defShred: "",
    healingBonus: "",
    shieldStrength: "",
  });
  const [scaleStat, setScaleStat] = useState<"atk" | "def" | "hp" | "em">("atk");
  const [charLvRaw, setCharLvRaw] = useState("90");
  const [mainAscension, setMainAscension] = useState(6);
  const [mainWeaponLevel, setMainWeaponLevel] = useState(90);
  const [mainWeaponAscension, setMainWeaponAscension] = useState(6);
  const [showDpsStats, setShowDpsStats] = useState(true);
  const [customStats, setCustomStats] = useState<Partial<AggregatedBuffs>>({});
  const [mainCons, setMainCons] = useState<boolean[]>(
    [false, false, false, false, false, false]
  );
  /* main-DPS kit/passive/constellation buff toggles (auto-computed) */
  const [mainEnabled, setMainEnabled] = useState<Record<string, boolean>>({});
  /* main-DPS runtime effect-state (stack counts + named-state flags), keyed
     by ActiveBuff id — drives the generic stack/state controls. */
  const [mainEffectState, setMainEffectState] = useState<Record<string, EffectRuntimeState>>({});
  /* main DPS weapon effects — parsed passive rows. Toggles are kept in a
     separate map so switching weapon/refinement can't cascade setState in an
     effect; enabled defaults to true for effects without an explicit toggle. */
  const [mainWeaponEffectToggles, setMainWeaponEffectToggles] = useState<Record<string, boolean>>({});

  const mainWeaponEffects = useMemo(() => {
    const wp = weaponPassives[mainWeaponId];
    if (!wp?.effects?.length) return [] as Effect[];
    return wp.effects.map((e) => ({
      ...e,
      value: e.scaling?.refinement?.[mainWeaponRefine] ?? e.value,
      refinement: mainWeaponRefine,
      enabled: mainWeaponEffectToggles[e.id] !== false,
    }));
  }, [mainWeaponId, weaponPassives, mainWeaponRefine, mainWeaponEffectToggles]);

  const toggleMainWeaponEffect = (effectId: string) => {
    setMainWeaponEffectToggles((prev) => ({
      ...prev,
      [effectId]: !(prev[effectId] !== false),
    }));
  };

  /* main DPS artifact pieces (5 slots) + optional artifact rows */
  const [mainPieces, setMainPieces] = useState<string[]>(["", "", "", "", ""]);
  const [mainArtifacts, setMainArtifacts] = useState<ArtifactSlot[]>([]);

  /* per-source nukes (NA / Skill / ULT) + the baseline "patokan" */
  const [sources, setSources] = useState<DamageSource[]>([]);
  const [baseline, setBaseline] = useState<DamageSourceKey>("burst");
  /* manual talent levels (1-15), seeded by level-90 caps; the picker raises
     them. Effective level = manual + C3/C5 + character/party modifiers. */
  const [manualTalentLevels, setManualTalentLevels] = useState<{
    na: number;
    skill: number;
    burst: number;
  }>({ na: 10, skill: 10, burst: 10 });
  const talentMult =
    sources.find((s) => s.key === baseline)?.mult ?? sources.find((s) => s.enabled)?.mult ?? 0;

  /* Mavuika Fighting Spirit (0..200) - completely independent from enemy stacks */
  const [fightingSpirit, setFightingSpirit] = useState<number>(200);
  /* Transferred buffs from simulated cross-party swap rotations */
  const [transferredBuffs, setTransferredBuffs] = useState<any[]>([]);

  /* ---- boss ---- */
  const [bossId, setBossId] = useState("ichcahuipilli");
  const [stateId, setStateId] = useState("aegis");
  const [stacks, setStacks] = useState(0);
  const [dmgType, setDmgType] = useState<"elemental" | "physical">("elemental");
  const [enemyLv, setEnemyLv] = useState(0);
  /* raw text when the Custom… level input is being edited */
  const [enemyLvRaw, setEnemyLvRaw] = useState("");
  const isCustomLv = enemyLvRaw !== "";
  const enemyLvValue = isCustomLv
    ? Math.min(200, Math.max(1, parseInt(enemyLvRaw) || 1))
    : enemyLv;
  const [coopPlayers, setCoopPlayers] = useState(1);
  const [bossHpRaw, setBossHpRaw] = useState("5000000");
  /* custom enemy — manual per-element / physical RES and overridden level */
  const [customEnemy, setCustomEnemy] = useState({
    resMap: { pyro: 10, hydro: 10, cryo: 10, electro: 10, anemo: 10, geo: 10, dendro: 10 },
    resPhys: 10,
    level: 90,
  });
  /* elemental aura currently on the enemy — gates which reactions can fire */
  const [enemyAura, setEnemyAura] = useState<AuraType>("none");
  /* selected reaction for damage calculation */
  const [selectedReaction, setSelectedReaction] = useState<string>("");
  /* who triggers the reaction — the trigger character's EM & level are used,
     not the main DPS's blindly. */
  const [reactionTriggerId, setReactionTriggerId] = useState("main-dps");
  const [reactionEnabled, setReactionEnabled] = useState(true);
  /* Bloom core on the field — required for Hyperbloom / Burgeon. */
  const [reactionCore, setReactionCore] = useState(true);

  /* ---- team foods — one pick per category (ATK / CRIT / Other) + 1 potion.
         Same-category picks overwrite each other, like in-game. ---- */
  const [foodPick, setFoodPick] = useState<Record<string, string>>({});
  const [potionPick, setPotionPick] = useState("");

  /* ---- supports (max 3) ---- */
  const [members, setMembers] = useState<TeamMember[]>(
    () => [0, 1, 2].map((i) => EMPTY_MEMBER(`m${i}`))
  );

  /* optional / bug-stacking sections — one toggle per member, collapsed by default */
  const { t, locale } = useLanguage();
  const [showcaseManagerOpen, setShowcaseManagerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [sectionsOpen, setSectionsOpen] = useState<Record<string, boolean>>({
    transferred: true,
    food: false,
  });

  const mainCharData = chars.find((c) => c.name === mainChar);
  const currentBoss = SHOWCASE_BOSSES.find((b) => b.id === bossId);

  const handleLoadShowcase = (sc: SavedShowcase) => {
    if (!sc?.dps) return;
    setMainChar(sc.dps.charName || "");
    setCharLvRaw(sc.dps.charLv ? sc.dps.charLv.toString() : "90");
    setMainAscension(sc.dps.ascension !== undefined ? sc.dps.ascension : 6);
    setMainWeaponId(sc.dps.weaponId || "");
    if (sc.dps.weaponLevel !== undefined) setMainWeaponLevel(sc.dps.weaponLevel);
    if (sc.dps.weaponAscension !== undefined) setMainWeaponAscension(sc.dps.weaponAscension);
    setMainWeaponRefine(sc.dps.refinement || 1);
    setMainCons(sc.dps.cons || [false, false, false, false, false, false]);
    setManualTalentLevels(sc.dps.talentLevels || { na: 10, skill: 10, burst: 10 });
    setMainPieces(sc.dps.pieces || ["", "", "", "", ""]);
    setScaleStat(sc.dps.scaleStat || "atk");
    setStatRaws(sc.dps.statRaws || {});
    setMainEnabled(sc.dps.enabled || {});
    setMainEffectState(sc.dps.effectState || {});
    setMainWeaponEffectToggles(sc.dps.weaponEffectToggles || {});
    if (sc.dps.fightingSpirit !== undefined) setFightingSpirit(sc.dps.fightingSpirit);
    if (sc.dps.baseline) setBaseline(sc.dps.baseline as DamageSourceKey);

    // Restore full supports configuration including optional slots and collapsed UI state
    const rawSupports = sc.supports || [];
    const totalSlotCount = Math.max(3, rawSupports.length);
    const restoredMembers: TeamMember[] = [];

    for (let i = 0; i < totalSlotCount; i++) {
      const sup = rawSupports[i];
      const slotId = sup?.id || `m${i}`;
      if (!sup || !sup.charName) {
        restoredMembers.push(EMPTY_MEMBER(slotId));
        continue;
      }
      const supChar = chars.find((x) => x.name === sup.charName || x.id === sup.charName || x.id === sup.charId);
      const supWeapon = weapons.find((w) => w.id === sup.weaponId);
      restoredMembers.push({
        id: slotId,
        charId: supChar?.id ?? sup.charId ?? "",
        charName: supChar?.name ?? sup.charName,
        element: supChar?.vision ?? sup.element ?? "",
        weaponType: supChar?.weapon ?? sup.weaponType ?? "",
        weaponId: sup.weaponId ?? "",
        weaponName: supWeapon?.name ?? sup.weaponName ?? "",
        weaponBaseAtk: supWeapon?.baseAtk ?? sup.weaponBaseAtk ?? 0,
        weaponLevel: sup.weaponLevel ?? 90,
        weaponAscension: sup.weaponAscension ?? 6,
        refinement: sup.refinement ?? 1,
        cons: sup.cons ?? [false, false, false, false, false, false],
        pieces: sup.pieces ?? ["", "", "", "", ""],
        artifacts: Array.isArray(sup.artifacts) ? sup.artifacts : [],
        enabled: sup.enabled ?? {},
        level: sup.level ?? 90,
        ascension: sup.ascension ?? 6,
        talentLevels: sup.talentLevels ?? { na: 10, skill: 10, burst: 10 },
        baseAtk: supChar ? (supWeapon?.baseAtk ?? 0) : 0,
        stats: sup.stats ? (sup.stats as any) : {
          atk: 0, hp: 0, em: 0, def: 0, er: 100, critRate: 5, critDmg: 50,
          dmgBonus: 0, dmgBonusPhys: 0,
          atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
          dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
          dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
          dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0,
          dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0,
          resShred: 0, resShredPhys: 0, defShred: 0,
          shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
        },
        statRaws: sup.statRaws ?? {},
        buffs: Array.isArray(sup.buffs) ? sup.buffs : [],
        weaponEffects: sup.weaponEffects ?? weaponEffectsFor(sup.weaponId ?? "", sup.refinement ?? 1),
        effectState: sup.effectState ?? {},
        isOptional: sup.isOptional !== undefined ? sup.isOptional : i >= 3,
        isBench: sup.isBench,
        collapsed: sup.collapsed !== undefined ? sup.collapsed : true,
      });
    }

    setMembers(restoredMembers);

    if (Array.isArray(sc.transferredBuffs)) {
      setTransferredBuffs(sc.transferredBuffs);
    }

    if (sc.enemy) {
      if (sc.enemy.id) setBossId(sc.enemy.id);
      if (sc.enemy.stateId) setStateId(sc.enemy.stateId);
      if (sc.enemy.stacks !== undefined) setStacks(sc.enemy.stacks);
      if (sc.enemy.dmgType) setDmgType(sc.enemy.dmgType);
      if (sc.enemy.level) setEnemyLvRaw(sc.enemy.level.toString());
      if (sc.enemy.hp) setBossHpRaw(sc.enemy.hp.toString());
      if (sc.enemy.resMap) setCustomEnemy((prev) => ({
        ...prev,
        resMap: { ...prev.resMap, ...sc.enemy.resMap },
        resPhys: sc.enemy.resPhys !== undefined ? sc.enemy.resPhys : prev.resPhys,
      }));
      if (sc.enemy.coopPlayerCount) setCoopPlayers(sc.enemy.coopPlayerCount);
    }
    if (sc.reaction) {
      if (sc.reaction.aura) setEnemyAura(sc.reaction.aura as AuraType);
      if (sc.reaction.selectedReactionId) setSelectedReaction(sc.reaction.selectedReactionId);
      if (sc.reaction.triggerElement) setReactionTriggerId(sc.reaction.triggerElement);
      if (sc.reaction.enabled !== undefined) setReactionEnabled(sc.reaction.enabled);
      if (sc.reaction.reactionCore !== undefined) setReactionCore(sc.reaction.reactionCore);
    }
    if (sc.food) {
      setFoodPick(sc.food.foodPick ?? {});
      setPotionPick(sc.food.potionPick ?? "");
    }
    if (sc.customStats) setCustomStats(sc.customStats);
    if (sc.uiState?.sections) {
      setSectionsOpen((prev) => ({ ...prev, ...sc.uiState?.sections }));
    }
  };

  /* Auto-restore active showcase from localStorage on initial load */
  useEffect(() => {
    if (hydrated || chars.length === 0) return;
    const saved = getActiveShowcaseState();
    if (saved && saved.dps?.charName) {
      handleLoadShowcase(saved);
    }
    setHydrated(true);
  }, [chars, hydrated]);

  const updateMember = (idx: number, patch: Partial<TeamMember>) => {
    setMembers((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, ...patch } : m))
    );
  };

  /* runtime effect-state for one support's buff row (stacks / named states) */
  const setMemberEffectState = (idx: number, id: string, next: EffectRuntimeState) => {
    setMembers((prev) =>
      prev.map((m, i) =>
        i === idx ? { ...m, effectState: { ...(m.effectState ?? {}), [id]: next } } : m
      )
    );
  };

  const addMember = () =>
    setMembers((prev) => [
      ...prev,
      EMPTY_MEMBER(`mx-${Math.random().toString(36).slice(2, 8)}`),
    ]);

  const removeMember = (idx: number) =>
    setMembers((prev) => prev.filter((_, i) => i !== idx));

  const selectSupportChar = (idx: number, name: string) => {
    const c = chars.find((x) => x.name === name);
    if (!c) {
      updateMember(idx, EMPTY_MEMBER(`m${idx}`));
      return;
    }
    const defaultWeapon = findDefaultWeapon(weapons, c.weapon);
    const resolved = resolveCharacterStats({
      charId: c.id,
      charName: c.name,
      weaponType: c.weapon,
      vision: c.vision,
      level: 90,
      ascension: 6,
      weapon: {
        weaponId: defaultWeapon?.id ?? "1-star-default",
        weaponName: defaultWeapon?.name ?? "Dull Blade",
        weaponType: c.weapon,
        rarity: 1,
        level: 1,
        baseAtk: defaultWeapon?.baseAtk ?? 23,
        secondaryStat: "",
        secondaryValue: 0,
        refinement: 1,
        passiveEnabled: true,
      },
      artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
      modifiers: { additionalStats: {}, buffs: [], debuffs: [], food: {} },
    });

    updateMember(idx, {
      charId: c.id,
      charName: c.name,
      element: c.vision,
      weaponType: c.weapon,
      weaponId: defaultWeapon?.id ?? "",
      weaponName: defaultWeapon?.name ?? "",
      weaponBaseAtk: defaultWeapon?.baseAtk ?? 0,
      refinement: 1,
      baseAtk: resolved.charBaseAtk,
      cons: [false, false, false, false, false, false],
      pieces: ["", "", "", "", ""],
      artifacts: [],
      stats: {
        ...resolved.resolvedStats,
      },
      enabled: {},
      buffs: [],
    });
  };

  const weaponEffectsFor = (weaponId: string, refinement: number): Effect[] | undefined => {
    const wp = weaponPassives[weaponId];
    if (!wp?.effects?.length) return undefined;
    return wp.effects.map(e => ({
      ...e,
      value: e.scaling?.refinement?.[refinement] ?? e.value,
      refinement,
      enabled: true,
    }));
  };

  const selectMemberWeapon = (idx: number, weaponId: string) => {
    const w = weapons.find((x) => x.id === weaponId);
    updateMember(idx, {
      weaponId,
      weaponName: w?.name ?? "",
      weaponBaseAtk: w?.baseAtk ?? 0,
      refinement: 1,
      weaponEffects: weaponEffectsFor(weaponId, 1),
    });
  };

  const setMemberRefine = (idx: number, refinement: number) =>
    updateMember(idx, {
      refinement,
      weaponEffects: weaponEffectsFor(
        members[idx]?.weaponId ?? "",
        refinement
      ),
    });

  const toggleMemberWeaponEffect = (idx: number, effectId: string) => {
    setMembers((prev) =>
      prev.map((m, i) => {
        if (i !== idx) return m;
        const buffId = `weaponfx-${effectId}`;
        const enabled = { ...m.enabled };
        enabled[buffId] = enabled[buffId] === false;
        return { ...m, enabled };
      })
    );
  };

  const clearMemberWeapon = (idx: number) =>
    updateMember(idx, {
      weaponId: "",
      weaponName: "",
      weaponBaseAtk: 0,
      refinement: 1,
    });

  const clearMemberArtifacts = (idx: number) =>
    updateMember(idx, { pieces: ["", "", "", "", ""], artifacts: [] });

  const clearAllMembers = () =>
    setMembers((prev) => prev.map((m) => ({ ...EMPTY_MEMBER(m.id) })));

  const removeOptionalMembers = () =>
    setMembers((prev) => prev.filter((_, i) => i < 3));

  const [roleWarningMessage, setRoleWarningMessage] = useState<string | null>(null);

  const handleFieldTypeChange = (idx: number, nextFieldType: FieldType) => {
    const result = setSupportFieldType(members, idx, nextFieldType);
    if (!result.success) {
      setRoleWarningMessage(
        result.error ||
          "Maximum 3 On-field Supports allowed. DPS already occupies the main active-field slot."
      );
      setTimeout(() => {
        setRoleWarningMessage(null);
      }, 4500);
      return;
    }
    setMembers(result.members);
    setRoleWarningMessage(null);
  };

  const handleSetAsDps = (supportIndex: number) => {
    const targetSupport = members[supportIndex];
    if (!targetSupport || !targetSupport.charName) return;

    // Snapshot current main DPS configuration
    const prevMainChar = mainChar;
    const prevMainCharData = mainCharData;
    const prevMainWeaponId = mainWeaponId;
    const prevMainWeaponLevel = mainWeaponLevel;
    const prevMainWeaponAscension = mainWeaponAscension;
    const prevMainWeaponRefine = mainWeaponRefine;
    const prevMainCons = mainCons;
    const prevMainPieces = mainPieces;
    const prevStatRaws = statRaws;
    const prevMainEnabled = mainEnabled;
    const prevMainEffectState = mainEffectState;
    const prevCharLv = parseFloat(charLvRaw) || 90;
    const prevAscension = mainAscension;
    const prevTalentLevels = manualTalentLevels;

    // Swap target support into Main DPS state
    setMainChar(targetSupport.charName);
    setCharLvRaw((targetSupport.level ?? 90).toString());
    setMainAscension(targetSupport.ascension ?? 6);
    setMainWeaponId(targetSupport.weaponId);
    setMainWeaponLevel(targetSupport.weaponLevel ?? 90);
    setMainWeaponAscension(targetSupport.weaponAscension ?? 6);
    setMainWeaponRefine(targetSupport.refinement ?? 1);
    setMainCons(targetSupport.cons);
    setManualTalentLevels(targetSupport.talentLevels ?? { na: 10, skill: 10, burst: 10 });
    setMainPieces(targetSupport.pieces ?? ["", "", "", "", ""]);
    setStatRaws(targetSupport.statRaws ?? {});
    setMainEnabled(targetSupport.enabled ?? {});
    setMainEffectState(targetSupport.effectState ?? {});

    // Put previous Main DPS into the support slot
    setMembers((prev) =>
      prev.map((m, i) => {
        if (i !== supportIndex) return m;
        if (!prevMainChar) return EMPTY_MEMBER(m.id);
        return {
          ...m,
          charId: prevMainCharData?.id || prevMainChar,
          charName: prevMainChar,
          element: prevMainCharData?.vision || "Pyro",
          weaponType: prevMainCharData?.weapon || "Sword",
          weaponId: prevMainWeaponId,
          weaponName: mainWeapon?.name || "",
          weaponBaseAtk: mainWeapon?.baseAtk || 0,
          weaponLevel: prevMainWeaponLevel,
          weaponAscension: prevMainWeaponAscension,
          refinement: prevMainWeaponRefine,
          level: prevCharLv,
          ascension: prevAscension,
          talentLevels: prevTalentLevels,
          baseAtk: 0,
          cons: prevMainCons,
          pieces: prevMainPieces,
          artifacts: [],
          statRaws: prevStatRaws,
          enabled: prevMainEnabled,
          effectState: prevMainEffectState,
          fieldType: targetSupport.fieldType || getFieldType("support", supportIndex),
          collapsed: false,
        };
      })
    );
  };

  const toggleMemberBuff = (idx: number, buffId: string, on: boolean) => {
    setMembers((prev) =>
      prev.map((m, i) => {
        if (i !== idx) return m;
        const enabled = { ...m.enabled };
        enabled[buffId] = on;
        return { ...m, enabled };
      })
    );
  };

  /* free-form buff rows */
  const addBuff = (idx: number, b: EditableBuff) =>
    updateMember(idx, { buffs: [...members[idx].buffs, b] });

  const removeBuff = (idx: number, buffId: string) =>
    updateMember(idx, {
      buffs: members[idx].buffs.filter((b) => b.id !== buffId),
    });

  const patchBuff = (idx: number, buffId: string, patch: Partial<EditableBuff>) =>
    updateMember(idx, {
      buffs: members[idx].buffs.map((b) =>
        b.id === buffId ? { ...b, ...patch } : b
      ),
    });

  const patchBuffValue = (
    idx: number,
    buffId: string,
    key: keyof EditableBuff["value"],
    num: number
  ) =>
    updateMember(idx, {
      buffs: members[idx].buffs.map((b) =>
        b.id === buffId ? { ...b, value: { ...b.value, [key]: num } } : b
      ),
    });

  const setBuffStat = (
    idx: number,
    buffId: string,
    key: keyof EditableBuff["value"]
  ) =>
    updateMember(idx, {
      buffs: members[idx].buffs.map((b) =>
        b.id === buffId
          ? { ...b, value: { ...b.value, [key]: 0 } }
          : b
      ),
    });

  const clearBuffStat = (
    idx: number,
    buffId: string,
    key: keyof EditableBuff["value"]
  ) =>
    updateMember(idx, {
      buffs: members[idx].buffs.map((b) => {
        if (b.id !== buffId) return b;
        const value = { ...b.value };
        delete value[key];
        return { ...b, value };
      }),
    });

  /* ---- live computation ---- */
  const isCustomEnemy = bossId === "custom";
  const boss: ShowcaseBoss = useMemo(
    () =>
      isCustomEnemy
        ? {
            id: "custom",
            name: "Custom Enemy",
            label: "Manual RES / level",
            iconFile: "",
            icon: "",
            states: [] as ShowcaseBossState[],
          }
        : SHOWCASE_BOSSES.find((b) => b.id === bossId) ?? SHOWCASE_BOSSES[0],
    [isCustomEnemy, bossId]
  );
  const state: ShowcaseBossState = useMemo(
    () =>
      isCustomEnemy
        ? {
            id: "custom",
            name: "Custom",
            res: customEnemy.resMap.pyro,
            resPhys: customEnemy.resPhys,
            level: customEnemy.level || 90,
            note: `Manual enemy — RES per element · physical ${customEnemy.resPhys}% · Lv${customEnemy.level || 90}`,
          }
        : boss.states.find((s) => s.id === stateId) ?? boss.states[0],
    [isCustomEnemy, boss, stateId, customEnemy]
  );

  /* real enemy combat state — per-element RES, HP pool and current aura */
  const enemyState: EnemyState = useMemo(() => {
    const level =
      isCustomEnemy
        ? customEnemy.level || 90
        : enemyLvValue > 0
          ? enemyLvValue
          : state.level;
    const coopMult = coopPlayers >= 2 ? COOP_HP_MULT[coopPlayers] ?? 2.85 : 1;
    const hp = (parseFloat(bossHpRaw) || 5000000) * coopMult;
    const res = isCustomEnemy
      ? customEnemy.resMap
      : {
          pyro: state.res,
          hydro: state.res,
          cryo: state.res,
          electro: state.res,
          anemo: state.res,
          geo: state.res,
          dendro: state.res,
        };
    return {
      level,
      res,
      resPhys: state.resPhys,
    currentHp: hp,
      maxHp: hp,
      aura: enemyAura,
      status: enemyAura === "frozen" ? "frozen" : enemyAura === "quicken" ? "quicken" : "none",
    };
  }, [isCustomEnemy, customEnemy, state, enemyLvValue, bossHpRaw, coopPlayers, enemyAura]);

  const mainWeapon = weapons.find((w) => w.id === mainWeaponId);

  const teamElements = useMemo(
    () => [
      mainCharData?.vision ?? "",
      ...members.filter((m) => m.charName).map((m) => m.element),
    ],
    [mainCharData, members]
  );

  const resonances = useMemo(() => activeResonances(teamElements), [teamElements]);
  const [resonanceOn, setResonanceOn] = useState<Record<string, boolean>>({});

  const resonanceBuffs: EditableBuff[] = useMemo(
    () =>
      resonances.map((r) => ({
        id: r.id,
        name: r.name,
        desc: r.desc,
        source: "resonance" as const,
        value: { ...r.value },
        scope: "team" as BuffScope,
        on: resonanceOn[r.id] !== false,
      })),
    [resonances, resonanceOn]
  );

  /* ---- food categories ----------------------------------------------
   * In-game you can run one food per category (ATK / CRIT / other) plus one
   * elemental potion; picking another dish in the same category overwrites
   * it. Potions only apply when their element matches the DPS's element. */
  const potions = useMemo(
    () => foods.filter((f) => f.id.startsWith("potion-")),
    [foods]
  );

  const foodGroups = useMemo(() => {
    return foods
      .filter((b) => !b.id.startsWith("potion-"))
      .map((b) => ({
        sig: b.id,
        defs: [b],
        rep: b,
        cat: foodCategory(b),
        catLabel: categoryLabel(b),
        desc: b.desc,
      }))
      .sort((a, b) => a.catLabel.localeCompare(b.catLabel));
  }, [foods]);

  const potionElement = potionPick
    ? potionPick.replace("potion-", "").replace(/^\w/, (c) => c.toUpperCase())
    : "";
  const potionApplies =
    !!potionPick &&
    (!mainCharData || mainCharData.vision === potionElement);

  const foodAgg = useMemo(() => {
    const defs: BuffDef[] = [];
    for (const sig of Object.values(foodPick)) {
      const g = foodGroups.find((x) => x.sig === sig);
      if (g) defs.push(g.rep);
    }
    const potion = potions.find((p) => p.id === potionPick);
    if (potion && potionApplies) defs.push(potion);
    return aggregateBuffsFromDefs(defs);
  }, [foodPick, foodGroups, potions, potionPick, potionApplies]);

  const selectedFoodCount =
    Object.values(foodPick).filter(Boolean).length + (potionPick ? 1 : 0);

  /* ---- Single Source of Truth: Resolved Character Stats for All Supports ---- */
  const resolvedSupports = useMemo(() => {
    return members.map((m) => {
      if (!m.charName) return null;
      const charData = chars.find((x) => x.name === m.charName || x.id === m.charId);
      const weaponData = weapons.find((w) => w.id === m.weaponId);
      const defaultWeapon = findDefaultWeapon(weapons, charData?.weapon || m.weaponType || "Sword");

      // Convert user statRaws overrides to additionalStats numbers
      const additionalStats: Record<string, number> = {};
      if (m.statRaws) {
        for (const [k, v] of Object.entries(m.statRaws)) {
          const num = parseFloat(v);
          if (!isNaN(num)) additionalStats[k] = num;
        }
      }

      // Collect character kit self-buffs (e.g. Furina C2 +140% HP)
      const supportBuffsList: { stat: string; value: number; source: string }[] = [];
      const kit = SUPPORT_KITS[m.charName] || [];
      for (const def of kit) {
        if (def.fromCons !== undefined && !m.cons[def.fromCons - 1]) continue;
        if (m.enabled[def.id] === false) continue;
        const rawVal = typeof def.value === "function" ? def.value(m) : def.value;
        if (rawVal) {
          for (const [k, v] of Object.entries(rawVal)) {
            if (typeof v === "number" && v !== 0) {
              supportBuffsList.push({ stat: k, value: v, source: def.name });
            }
          }
        }
      }

      // Collect weapon self-passives (e.g. Key of Khaj-Nisut +20%..+40% HP)
      const weaponScaling = calculateWeaponStatScaling(m.weaponId, m.refinement ?? 1, m.stats || {}, m.effectState);
      if (weaponScaling?.selfBuffs) {
        for (const [k, v] of Object.entries(weaponScaling.selfBuffs)) {
          if (typeof v === "number" && v !== 0) {
            supportBuffsList.push({ stat: k, value: v, source: `${weaponData?.name || "Weapon"} (Passive)` });
          }
        }
      }

      return resolveCharacterStats({
        charId: charData?.id || m.charId || m.charName,
        charName: m.charName,
        weaponType: charData?.weapon || m.weaponType || "Sword",
        vision: charData?.vision || m.element || "Pyro",
        level: m.level ?? 90,
        ascension: m.ascension ?? 6,
        weapon: {
          weaponId: m.weaponId || defaultWeapon?.id || "1-star-default",
          weaponName: weaponData?.name || m.weaponName || defaultWeapon?.name || "Dull Blade",
          weaponType: charData?.weapon || m.weaponType || "Sword",
          rarity: weaponData?.rarity || 1,
          level: m.weaponLevel ?? 90,
          ascension: m.weaponAscension ?? 6,
          baseAtk: weaponData?.baseAtk || m.weaponBaseAtk || defaultWeapon?.baseAtk || 23,
          secondaryStat: weaponData?.statName ? normalizeAscensionStatName(weaponData.statName) : "",
          secondaryValue: weaponData?.statValue || 0,
          refinement: m.refinement || 1,
          passiveEnabled: true,
        },
        artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
        modifiers: {
          additionalStats,
          buffs: supportBuffsList,
          debuffs: [],
          food: foodAgg as Record<string, number>,
        },
      });
    });
  }, [members, chars, weapons, foodAgg]);

  const effectiveMembers: TeamMember[] = useMemo(() => {
    return members.map((m, idx) => {
      const res = resolvedSupports[idx];
      if (!res) return m;
      return {
        ...m,
        baseAtk: res.charBaseAtk,
        weaponBaseAtk: res.weaponBaseAtk,
        stats: {
          ...m.stats,
          ...(res.resolvedStats as unknown as TeamMemberStats),
        },
      };
    });
  }, [members, resolvedSupports]);

  const teamBuff = useMemo(
    () =>
      aggregateTeam(effectiveMembers.filter((m) => m.charName), {
        resonanceOn,
        resonanceBuffs,
      }),
    [effectiveMembers, resonanceOn, resonanceBuffs]
  );

  const memberBuffList = useMemo(
    () => effectiveMembers.map((m) => (m.charName ? memberBuffs(m) : ([] as ActiveBuff[]))),
    [effectiveMembers]
  );

  /* ---- main DPS kit / passive / constellation buffs ---------------------
   * The DPS gets the same auto-computed kit toggles as supports (Mavuika A1/A4,
   * Arlecchino C4/C6…), gated by its own constellations + weapon. */
  const mainMember: TeamMember | null = useMemo(() => {
    if (!mainChar) return null;
    return {
      id: "main-dps",
      charId: mainCharData?.id ?? "",
      charName: mainChar,
      element: mainCharData?.vision ?? "",
      weaponType: mainCharData?.weapon ?? "",
      weaponId: mainWeaponId,
      weaponName: mainWeapon?.name ?? "",
      weaponBaseAtk: mainWeapon?.baseAtk ?? 0,
      refinement: mainWeaponRefine ?? 1,
      baseAtk: 0,
      cons: mainCons,
      pieces: mainPieces,
      artifacts: mainArtifacts,
      stats: {
        atk: 0, hp: 0, em: 0, def: 0, er: 100, critRate: 5, critDmg: 50,
        dmgBonus: 0, dmgBonusPhys: 0,
        atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
        dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
        dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
        dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0,
        dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0,
        resShred: 0, resShredPhys: 0, defShred: 0,
        shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
      },
      enabled: mainEnabled,
      buffs: [],
      weaponEffects: mainWeaponEffects,
      effectState: mainEffectState,
    };
  }, [mainChar, mainCharData, mainWeaponId, mainWeapon, mainWeaponRefine, mainCons, mainEnabled, mainPieces, mainArtifacts, mainWeaponEffects, mainEffectState]);

  const mainBuffList = useMemo(
    () => (mainMember ? memberBuffs(mainMember) : ([] as ActiveBuff[])),
    [mainMember]
  );

  /** Party talent-level modifiers that reach the main DPS (generic — reads
     every active buff's talentLv, e.g. Tartaglia "Master of Weaponry" NA +1.
     Main-DPS self mods count; support self mods do not. */
  const partyTalentMods = useMemo(() => {
    const mods = { na: 0, skill: 0, burst: 0 };
    const apply = (b: ActiveBuff) => {
      if (b.talentLv && !b.locked) mods[b.talentLv.talent] += b.talentLv.value;
    };
    for (const b of mainBuffList) apply(b);
    for (const list of memberBuffList)
      for (const b of list)
        if (b.talentLv && !b.locked && b.scope === "party")
          mods[b.talentLv.talent] += b.talentLv.value;
    return mods;
  }, [mainBuffList, memberBuffList]);

  /* keep kit proc rows (C2 Balemoon Bloodfire etc.) in sync with the DPS */
  const mainKitSources = useMemo(
    () => (mainMember && mainChar ? kitProcSources(mainMember) : ([] as DamageSource[])),
    [mainMember, mainChar]
  );
  const allSources = useMemo(() => {
    if (mainKitSources.length === 0) return sources;
    const existing = new Set(sources.map((s) => s.key));
    const extra = mainKitSources.filter((k) => !existing.has(k.key));
    return extra.length > 0 ? [...sources, ...extra] : sources;
  }, [sources, mainKitSources]);

  /* resolved human label of the baseline source (arbitrary talent rows) */
  const baselineLabel = allSources.find((s) => s.key === baseline)?.label ?? baselineName(baseline);

  /* available reactions based on team composition + the enemy's current aura */
  const availableReactions = useMemo(() => {
    const teamElements: string[] = [];
    if (mainCharData?.vision) teamElements.push(mainCharData.vision);
    for (const m of members) {
      if (m.element) teamElements.push(m.element);
    }
    return getAvailableReactions(teamElements, enemyAura);
  }, [mainCharData, members, enemyAura]);

  /* ---- aggregated DPS buff stack (team + food + kit + ascension stat) ---- */
  const dpsBuffAgg = useMemo(() => {
    /* weapon ascension stat — optional, applied to the DPS */
    const asc: Partial<Record<string, number>> = {};
    if (mainUseAscStat && mainWeapon?.statName && mainWeapon?.statValue) {
      const name = (mainWeapon.statName || "").toLowerCase();
      if (name.includes("crit rate")) asc.critRate = mainWeapon.statValue;
      else if (name.includes("crit dmg")) asc.critDmg = mainWeapon.statValue;
      else if (name.includes("atk")) asc.atkPct = mainWeapon.statValue;
      else if (name.includes("elemental mastery") || name.includes("mastery"))
        asc.em = mainWeapon.statValue;
      else if (name.includes("energy recharge") || name.includes("recharge"))
        asc.er = mainWeapon.statValue;
      else if (name.includes("def")) asc.defPct = mainWeapon.statValue;
      else if (name.includes("hp")) asc.hpPct = mainWeapon.statValue;
    }

    const combined = mergeBuffValues(teamBuff, foodAgg) as AggregatedBuffs;
    /* main DPS kit / passive / const buffs — team-scope ones (Mavuika A4
       "active member", C2 DEF shred) AND self ones (C6 CR/CDMG) both boost
       the DPS itself, so every enabled row applies. Parsed weapon passives
       ride along as `weaponfx-*` rows with their stack/state metadata
       already resolved. */
    for (const b of mainBuffList) {
      if (b.locked) continue;
      Object.assign(combined, mergeBuffValues(combined, b.value));
    }
    // Add active transferred buffs (e.g. TTDS simulated rotation)
    for (const tb of transferredBuffs) {
      if (tb.active && tb.value) {
        Object.assign(combined, mergeBuffValues(combined, tb.value));
      }
    }
    combined.critRate = (combined.critRate ?? 0) + (asc.critRate ?? 0);
    combined.critDmg = (combined.critDmg ?? 0) + (asc.critDmg ?? 0);
    combined.atkPct = (combined.atkPct ?? 0) + (asc.atkPct ?? 0);
    combined.em = (combined.em ?? 0) + (asc.em ?? 0);
    combined.er = (combined.er ?? 0) + (asc.er ?? 0);
    combined.defPct = (combined.defPct ?? 0) + (asc.defPct ?? 0);
    combined.hpPct = (combined.hpPct ?? 0) + (asc.hpPct ?? 0);
    return { combined, asc };
  }, [teamBuff, foodAgg, mainBuffList, transferredBuffs, mainUseAscStat, mainWeapon]);

  /* ---- Single Source of Truth: Resolved Character Stats for Main DPS ---- */
  const resolvedMain = useMemo(() => {
    if (!mainChar) return null;
    const defaultWeapon = findDefaultWeapon(weapons, mainCharData?.weapon || "Sword");
    const combinedBuffs = dpsBuffAgg.combined;
    return resolveCharacterStats({
      charId: mainCharData?.id || mainChar,
      charName: mainChar,
      weaponType: mainCharData?.weapon || "Sword",
      vision: mainCharData?.vision || "Pyro",
      level: parseFloat(charLvRaw) || 90,
      ascension: mainAscension ?? 6,
      weapon: {
        weaponId: mainWeaponId || defaultWeapon?.id || "1-star-default",
        weaponName: mainWeapon?.name || defaultWeapon?.name || "Dull Blade",
        weaponType: mainCharData?.weapon || "Sword",
        rarity: mainWeapon?.rarity || 1,
        level: mainWeaponLevel ?? 90,
        ascension: mainWeaponAscension ?? 6,
        baseAtk: mainWeapon?.baseAtk || defaultWeapon?.baseAtk || (mainWeaponId ? 0 : 23),
        secondaryStat: mainWeapon?.statName ? normalizeAscensionStatName(mainWeapon.statName) : "",
        secondaryValue: mainWeapon?.statValue || 0,
        refinement: mainWeaponRefine || 1,
        passiveEnabled: true,
      },
      artifacts: { mainStats: {}, substats: {}, setBonuses: [] },
      modifiers: {
        additionalStats: {},
        buffs: Object.entries(combinedBuffs).map(([stat, val]) => ({ stat, value: val ?? 0, source: "Buff Stack" })),
        debuffs: [],
        food: foodAgg as Record<string, number>,
      },
    });
  }, [mainChar, mainCharData, charLvRaw, mainAscension, mainWeaponId, mainWeapon, mainWeaponLevel, mainWeaponAscension, mainWeaponRefine, weapons, dpsBuffAgg, foodAgg]);

  const mainBaseStat = scaleStat === "atk"
    ? (resolvedMain?.totalBaseAtk || (mainWeapon?.baseAtk ?? 23))
    : scaleStat === "hp"
    ? (resolvedMain?.charBaseHp || 10000)
    : scaleStat === "def"
    ? (resolvedMain?.charBaseDef || 700)
    : (resolvedMain?.resolvedStats.em || 0);

  const mainAtk = parseFloat(statRaws[scaleStat] || "") || mainBaseStat;

  /* reaction trigger candidates — characters whose element matches the
     reaction's trigger element. Their EM & level drive the reaction math. */
  const charLv = useMemo(() => Math.round(parseFloat(charLvRaw) || 90), [charLvRaw]);
  const triggerCandidates = useMemo(() => {
    const def = getReactionById(selectedReaction);
    if (!def) return [];
    const triggerElem = def.trigger;
    const list: Array<{ id: string; name: string; element: ElementType; em: number; level: number; role: string }> = [];
    if (mainCharData?.vision?.toLowerCase() === triggerElem.toLowerCase()) {
      const emVal = parseFloat(statRaws.em || "") || (resolvedMain?.resolvedStats.em ?? 0);
      list.push({ id: "main-dps", name: mainChar, element: mainCharData.vision.toLowerCase() as ElementType, em: emVal, level: charLv, role: "Main DPS" });
    }
    effectiveMembers.forEach((m, idx) => {
      const cData = chars.find((c) => c.name === m.charName || c.id === m.charId);
      if (cData?.vision?.toLowerCase() === triggerElem.toLowerCase()) {
        const supportEm = m.stats?.em ?? 0;
        const supportLv = m.level ?? 90;
        list.push({ id: m.id || `member-${idx}`, name: m.charName || `Support ${idx + 1}`, element: cData.vision.toLowerCase() as ElementType, em: supportEm, level: supportLv, role: `Support ${idx + 1}` });
      }
    });
    return list;
  }, [selectedReaction, mainCharData, statRaws.em, resolvedMain, charLv, effectiveMembers, chars, mainChar]);

  /* the full reaction scenario fed into the calc — owner, EM, level, aura */
  const reactionScenario: ReactionScenario | undefined = useMemo(() => {
    const def = getReactionById(selectedReaction);
    if (!def) return undefined;
    const trig =
      triggerCandidates.find((c) => c.id === reactionTriggerId) ??
      triggerCandidates[0];
    return {
      reactionId: selectedReaction,
      triggerCharacter: trig?.name ?? "",
      triggerElement: trig?.element ?? def.trigger,
      auraElement: enemyAura,
      triggerEM: trig?.em ?? 0,
      triggerLevel: trig?.level ?? 90,
      enabled: reactionEnabled,
      dendroCore: reactionCore,
    };
  }, [selectedReaction, triggerCandidates, reactionTriggerId, enemyAura, reactionEnabled, reactionCore]);

  // Immutable Unbuffed Base Snapshot for Before/After comparison
  const baseResult = useMemo(() => {
    if (!mainChar || !mainCharData) return null;
    const rate = parseFloat(statRaws.critRate || "") || (resolvedMain?.resolvedStats.critRate ?? 5);
    const cdmg = parseFloat(statRaws.critDmg || "") || (resolvedMain?.resolvedStats.critDmg ?? 50);
    const charLv = parseFloat(charLvRaw) || 90;

    return showcaseDamage({
      baseAtk: mainAtk,
      scaleStat,
      talentMult,
      fightingSpirit: 0,
      critRate: rate,
      critDmg: cdmg,
      charLv,
      state: { ...state, res: 10, resPhys: 10 },
      stacks: 0,
      stackPer: 0,
      activeBuffIds: [],
      buffs: {
        atkFlat: 0, atkPct: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
        dmgBonus: 0, dmgBonusPhys: 0, dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
        dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
        resShred: 0, resShredPhys: 0, critRate: 0, critDmg: 0, em: 0, er: 0,
        defShred: 0, reactionBonus: 0,
      },
      dmgType,
      element: mainCharData?.vision,
      sources: allSources,
      baseline,
      enemyLv: enemyLvValue || undefined,
      coopPlayers: 1,
    });
  }, [mainChar, mainCharData, mainAtk, scaleStat, talentMult, statRaws, resolvedMain, charLvRaw, state, dmgType, allSources, baseline, enemyLvValue]);

  const result = useMemo(() => {
    if (!mainChar || !mainCharData) return null;
    const rate = parseFloat(statRaws.critRate || "") || (resolvedMain?.resolvedStats.critRate ?? 5);
    const cdmg = parseFloat(statRaws.critDmg || "") || (resolvedMain?.resolvedStats.critDmg ?? 50);
    const charLv = parseFloat(charLvRaw) || 90;
    const { combined } = dpsBuffAgg;

    return showcaseDamage({
      baseAtk: mainAtk,
      scaleStat,
      talentMult,
      fightingSpirit,
      critRate: rate,
      critDmg: cdmg,
      charLv,
      state,
      stacks,
      stackPer: boss.stacks?.per ?? 0,
      activeBuffIds: [],
      buffs: combined,
      dmgType,
      element: mainCharData?.vision,
      customStats,
      sources: allSources,
      baseline,
      enemyLv: enemyLvValue || undefined,
      coopPlayers,
      enemyState,
      aura: enemyAura,
      reactionScenario,
    });
  }, [
    mainChar,
    mainCharData,
    allSources,
    resolvedMain,
    mainAtk,
    scaleStat,
    talentMult,
    fightingSpirit,
    baseline,
    enemyLvValue,
    coopPlayers,
    statRaws,
    charLvRaw,
    customStats,
    state,
    stacks,
    boss.stacks?.per,
    dpsBuffAgg,
    dmgType,
    enemyState,
    enemyAura,
    reactionScenario,
  ]);

  const caps = useMemo(() => {
    if (!result) return [];
    return [10_000_000, 20_000_000].map((cap) => {
      const { requiredNonCrit, requiredCdmg } = requiredStats(
        cap,
        result.nonCrit,
        result.cdmgTotal
      );
      const alreadyReached = result.critHit >= cap;
      const additionalCdmg = Math.max(0, requiredCdmg - result.cdmgTotal);
      return {
        cap,
        requiredNonCrit,
        requiredCdmg,
        additionalCdmg,
        alreadyReached,
      };
    });
  }, [result]);

  const countActiveBuffs = useMemo(
    () =>
      mainBuffList.filter((b) => !b.locked).length +
      memberBuffList.reduce((acc, list) => acc + list.filter((b) => !b.locked).length, 0) +
      members.reduce(
        (acc, m) => acc + m.buffs.filter((b) => b.on && Object.keys(b.value).length > 0).length,
        0
      ) +
      resonanceBuffs.filter((b) => b.on && Object.keys(b.value).length > 0).length +
      selectedFoodCount,
    [mainBuffList, memberBuffList, members, resonanceBuffs, selectedFoodCount]
  );

  /* full final-stat breakdown for the Final Stats panel (0 stays 0) */
  const dpsStats = useMemo(() => {
    const out: Record<string, number> = {};
    if (!resolvedMain) {
      for (const g of DPS_STAT_GROUPS)
        for (const f of g.fields) out[f.key] = 0;
      return out;
    }
    for (const g of DPS_STAT_GROUPS)
      for (const f of g.fields) out[f.key] = (resolvedMain.resolvedStats as unknown as Record<string, number>)[f.key] ?? 0;
    return out;
  }, [resolvedMain]);

  const fmtStat = (v: number, unit?: string) =>
    unit === "%" ? `${formatNum(v)}%` : formatNum(v);

  /* net buffs applied to the DPS (all sources merged), for the received panel */
  const teamBuffSummary = useMemo(
    () =>
      BUFF_AGG_LABELS.map(([key, label]) => ({
        key,
        label,
        value: dpsBuffAgg.combined[key] ?? 0,
      })).filter((x) => x.value !== 0),
    [dpsBuffAgg]
  );

  const currentShowcaseConfig = useMemo(() => ({
    title: mainChar ? `${mainChar} Showcase` : "My Showcase",
    dps: {
      charName: mainChar,
      charLv: parseFloat(charLvRaw) || 90,
      ascension: mainAscension,
      weaponId: mainWeaponId,
      weaponLevel: mainWeaponLevel,
      weaponAscension: mainWeaponAscension,
      refinement: mainWeaponRefine,
      cons: mainCons,
      talentLevels: manualTalentLevels,
      pieces: mainPieces,
      scaleStat,
      statRaws,
      enabled: mainEnabled,
      effectState: mainEffectState,
      weaponEffectToggles: mainWeaponEffectToggles,
      fightingSpirit,
      baseline,
    },
    supports: members.map((m, idx) => ({
      id: m.id,
      charName: m.charName,
      charId: m.charId,
      element: m.element,
      weaponType: m.weaponType,
      weaponId: m.weaponId,
      weaponName: m.weaponName,
      weaponLevel: m.weaponLevel ?? 90,
      weaponAscension: m.weaponAscension ?? 6,
      weaponBaseAtk: m.weaponBaseAtk,
      refinement: m.refinement ?? 1,
      cons: m.cons ?? [false, false, false, false, false, false],
      level: m.level ?? 90,
      ascension: m.ascension ?? 6,
      talentLevels: m.talentLevels,
      pieces: m.pieces ?? ["", "", "", "", ""],
      artifacts: m.artifacts,
      enabled: m.enabled ?? {},
      stats: m.stats,
      statRaws: m.statRaws,
      buffs: m.buffs,
      weaponEffects: m.weaponEffects,
      effectState: m.effectState,
      isOptional: idx >= 3 || m.isOptional,
      isBench: m.isBench,
      role: idx < 3 ? "support" : "optional",
      collapsed: m.collapsed,
    })),
    transferredBuffs,
    enemy: {
      id: bossId,
      name: currentBoss?.name ?? "Enemy",
      level: enemyLvValue,
      hp: parseFloat(bossHpRaw) || 5000000,
      resMap: customEnemy.resMap,
      coopPlayerCount: coopPlayers,
      stateId,
      stacks,
      dmgType,
      resPhys: customEnemy.resPhys,
    },
    reaction: {
      aura: enemyAura,
      triggerElement: reactionTriggerId,
      selectedReactionId: selectedReaction,
      enabled: !!selectedReaction && selectedReaction !== "no-reaction",
      reactionCore,
    },
    food: {
      foodPick,
      potionPick,
    },
    customStats,
    cachedPreview: result ? {
      critHit: result.critHit,
      nonCrit: result.nonCrit,
      avgHit: result.expected,
      baselineLabel,
    } : undefined,
    uiState: {
      sections: sectionsOpen,
    },
  }), [
    mainChar,
    charLvRaw,
    mainAscension,
    mainWeaponId,
    mainWeaponLevel,
    mainWeaponAscension,
    mainWeaponRefine,
    mainCons,
    manualTalentLevels,
    mainPieces,
    scaleStat,
    statRaws,
    mainEnabled,
    mainEffectState,
    mainWeaponEffectToggles,
    fightingSpirit,
    baseline,
    members,
    transferredBuffs,
    bossId,
    currentBoss,
    enemyLvValue,
    bossHpRaw,
    customEnemy,
    coopPlayers,
    stateId,
    stacks,
    dmgType,
    enemyAura,
    reactionTriggerId,
    selectedReaction,
    reactionCore,
    foodPick,
    potionPick,
    customStats,
    result,
    baselineLabel,
    sectionsOpen,
  ]);

  /* Debounced auto-persistence of active live build state */
  useEffect(() => {
    if (!hydrated || !mainChar) return;
    const timeout = setTimeout(() => {
      saveActiveShowcaseState(currentShowcaseConfig);
    }, 400);
    return () => clearTimeout(timeout);
  }, [hydrated, mainChar, currentShowcaseConfig]);

  return (
    <div className="space-y-6">
      {rosterError && (
        <p className="text-xs text-theme-text-muted">
          Roster sync: {rosterError} — using cached data.
        </p>
      )}

      {/* ===== SHOWCASE MANAGER BAR ===== */}
      <div className="genshin-frame animate-fade-up border border-genshin-gold/40 bg-theme-bg-secondary/60 px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-lg">
        <div className="flex items-center gap-3">
          <SparklesIcon className="w-5 h-5 text-genshin-gold shrink-0" />
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-genshin-gold">
              {t("showcase.saveTitle")}
            </span>
            <span className="block text-[10px] text-theme-text-muted">
              Auto-saved locally. Manage up to 4 builds or export/import JSON.
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowcaseManagerOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider bg-genshin-accent text-theme-bg rounded hover:opacity-90 transition cursor-pointer shrink-0"
          aria-label={t("showcase.saveTitle")}
        >
          <SparklesIcon className="w-3.5 h-3.5" />
          <span>{t("showcase.saveTitle")}</span>
        </button>
      </div>

      <ShowcaseManagerModal
        open={showcaseManagerOpen}
        onClose={() => setShowcaseManagerOpen(false)}
        currentConfig={currentShowcaseConfig}
        onLoadShowcase={handleLoadShowcase}
      />

      <div className="genshin-frame animate-fade-up border border-genshin-accent/40 bg-theme-bg-secondary/40 px-5 py-4 flex items-center justify-between gap-4">
        <span className="text-[11px] md:text-xs tracking-[0.25em] uppercase text-theme-text-secondary">
          {countActiveBuffs > 0
            ? `${countActiveBuffs} team buffs active · auto-updates with every input`
            : "Pick a main DPS + up to 3 supports — damage predicts live"}
        </span>
        <span className="text-genshin-accent text-xl animate-twinkle">★</span>
      </div>

      {/* ===== MAIN DPS ===== */}
      <Panel delay={40}>
        <div className="flex items-center gap-3 mb-5 flex-wrap">
          <SectionTitle accent={ACCENTS.gold}>Main DPS</SectionTitle>
          {/* DPS is always on-field by definition */}
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold border tracking-wider uppercase bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shrink-0 shadow-sm"
            title="DPS is always active on the field by definition"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)] animate-pulse" />
            <span>On-field (DPS)</span>
          </span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start mb-6">
          <div className="lg:col-span-5 w-full">
            <CharacterPicker
              label="Character"
              value={mainCharData?.id ?? ""}
              characters={chars.map((c) => ({
                id: c.id,
                name: c.name,
                vision: c.vision,
                nation: c.nation,
                rarity: c.rarity,
                icon: c.icon,
              }))}
              onSelect={(id) => {
                const c = chars.find((x) => x.id === id);
                setMainChar(c?.name ?? "");
                if (c) {
                  // Assign default 1-star weapon for this character's weapon type
                  const defaultWeapon = findDefaultWeapon(weapons, c.weapon);
                  setMainWeaponId(defaultWeapon?.id ?? "");
                  setMainCons([false, false, false, false, false, false]);
                  setStatRaws({});
                  const cap = getBaseTalentLevelCap(parseFloat(charLvRaw) || 90);
                  setManualTalentLevels({ na: cap, skill: cap, burst: cap });
                } else {
                  setMainWeaponId("");
                  setMainCons([false, false, false, false, false, false]);
                  setSources([]);
                  setStatRaws({});
                }
              }}
              accent={ACCENTS.gold}
              elementIcons={elementIconsMap}
              placeholder="Select a character…"
            />
          </div>
          <div className="lg:col-span-7 w-full">
            <WeaponPicker
              label="Weapon"
              value={mainWeaponId}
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
              typeFilter={mainCharData?.weapon}
              onSelect={setMainWeaponId}
              accent={ACCENTS.teal}
              placeholder={mainCharData ? "Select a weapon…" : "Pick a character first"}
              refinement={mainWeaponRefine}
              onRefinement={setMainWeaponRefine}
              {...weaponPassiveProps(mainWeaponId, mainWeaponRefine, weaponPassives)}
              weaponEffects={mainWeaponEffects}
              onToggleEffect={toggleMainWeaponEffect}
              allowClear
            />
          </div>
        </div>

        {/* ===== CHARACTER STATS — full registry (base of truth) ===== */}
        <CollapsibleSection
          title="Character Stats"
          summary={mainChar ? `HP ${Math.round(dpsStats.hp ?? 0)} · ATK ${Math.round(dpsStats.atk ?? 0)} · CR ${(dpsStats.critRate ?? 5).toFixed(1)}% · CD ${(dpsStats.critDmg ?? 50).toFixed(1)}%` : undefined}
          accent={ACCENTS.gold}
          className="mb-5"
        >
          <CharacterStatEditor
            statRaws={statRaws}
            onChange={(key, val) => setStatRaws((r) => ({ ...r, [key]: val }))}
            resolvedStats={resolvedMain?.resolvedStats as unknown as Record<string, number>}
            charName={mainChar}
            accent={ACCENTS.gold}
            scaleStat={scaleStat}
            onScaleStat={(st) => setScaleStat(st)}
            baseStats={{
              hp: resolvedMain?.charBaseHp ?? 0,
              atk: resolvedMain?.totalBaseAtk ?? 0,
              def: resolvedMain?.charBaseDef ?? 0,
              em: 0,
              critRate: 5,
              critDmg: 50,
              er: 100,
            }}
            buffStats={dpsBuffAgg.combined as unknown as Record<string, number>}
          />
        </CollapsibleSection>

        {/* ===== CHARACTER & WEAPON PROGRESSION (UNIVERSAL SYSTEM) ===== */}
        {mainChar && (
          <CollapsibleSection
            title="Progression & Talents"
            summary={`Lv. ${charLvRaw}/${getMaxLevelForAscension(mainAscension)} · C${mainCons.filter(Boolean).length} · Weapon Lv. ${mainWeaponLevel} R${mainWeaponRefine}`}
            accent={ACCENTS.gold}
            className="mb-5"
          >
            <div className="space-y-4">
              <CharacterProgressionEditor
                charName={mainChar}
                level={parseFloat(charLvRaw) || 90}
                ascension={mainAscension}
                onLevelChange={(lv, asc) => {
                  setCharLvRaw(lv.toString());
                  setMainAscension(asc);
                  const cap = getBaseTalentLevelCap(lv);
                  setManualTalentLevels((prev) => ({
                    na: Math.min(prev.na, cap),
                    skill: Math.min(prev.skill, cap),
                    burst: Math.min(prev.burst, cap),
                  }));
                }}
                onAscensionChange={(asc) => setMainAscension(asc)}
                talentLevels={manualTalentLevels}
                onTalentLevelsChange={setManualTalentLevels}
                cons={mainCons}
                onConsChange={setMainCons}
                accent={ACCENTS.gold}
              />

              {mainWeapon && (
                <WeaponProgressionEditor
                  weaponName={mainWeapon.name}
                  rarity={mainWeapon.rarity}
                  level={mainWeaponLevel}
                  ascension={mainWeaponAscension}
                  refinement={mainWeaponRefine}
                  onLevelChange={(wLv, wAsc) => {
                    setMainWeaponLevel(wLv);
                    setMainWeaponAscension(wAsc);
                  }}
                  onAscensionChange={(wAsc) => setMainWeaponAscension(wAsc)}
                  onRefinementChange={(r) => setMainWeaponRefine(r)}
                  accent={ACCENTS.teal}
                />
              )}

              {mainWeapon?.statName ? (
                <div className="bg-theme-bg/60 p-4 border border-theme-border rounded-lg">
                  <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-theme-text mb-1">
                    <span style={{ color: ACCENTS.gold }}>
                      <SwordIcon />
                    </span>
                    Weapon Bonus Stat Toggle
                  </span>
                  <span className="block text-[10px] text-theme-text-muted mb-3">
                    {mainWeapon.statName} +{mainWeapon.statValue} — optional, toggle off if the secondary stat isn&apos;t desired
                  </span>
                  <ToggleRow
                    id="main-asc"
                    label={mainUseAscStat ? "Applied" : "Ignored"}
                    desc={`${mainWeapon.statName} +${mainWeapon.statValue}% added to the DPS`}
                    checked={mainUseAscStat}
                    onChange={setMainUseAscStat}
                    accent={ACCENTS.gold}
                  />
                </div>
              ) : null}
            </div>
          </CollapsibleSection>
        )}

        {/* Full Kit Damage & Talent Scaling (Full-Width Responsive Panel) */}
        <CollapsibleSection
          title="Talents & Scaling"
          summary={`Baseline: ${baseline}`}
          accent={ACCENTS.red}
          className="mb-5"
        >
          <TalentSourcesPicker
            charName={mainChar}
            sources={allSources}
            baseline={baseline}
            onChange={setSources}
            onBaseline={setBaseline}
            accent={ACCENTS.red}
            disabled={!mainChar}
            charLv={parseFloat(charLvRaw) || 90}
            cons={mainCons}
            levels={manualTalentLevels}
            onLevels={setManualTalentLevels}
            extraLevels={partyTalentMods}
          />

          {/* Mavuika / Natlan Fighting Spirit Control */}
          {(mainChar === "Mavuika" || mainChar.toLowerCase().includes("mavuika") || allSources.some((s) => s.key.includes("sunfell") || s.label.toLowerCase().includes("sunfell"))) && (
            <div className="mt-4 p-3.5 rounded-lg bg-red-950/20 border border-red-500/30">
              <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                <div>
                  <span className="text-xs font-bold text-genshin-gold block uppercase tracking-wider">
                    Mavuika Fighting Spirit (0 – 200)
                  </span>
                  <span className="text-[9px] text-theme-text-muted">
                    Scales Sunfell Slice base talent multiplier (+2.88% ATK / point at Lv10, +3.40% at Lv13)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={fightingSpirit}
                    onChange={(e) => setFightingSpirit(Math.max(0, Math.min(200, parseInt(e.target.value) || 0)))}
                    className="w-16 text-center font-bold text-sm bg-theme-bg border border-red-500/50 rounded py-1 text-genshin-gold"
                  />
                  <span className="text-xs font-bold text-theme-text-muted">/ 200 pts</span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                value={fightingSpirit}
                onChange={(e) => setFightingSpirit(parseInt(e.target.value))}
                className="w-full accent-red-500 mt-1 cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-theme-text-muted mt-1">
                <span>0 (Min)</span>
                <span className="text-genshin-gold font-semibold">
                  Talent Scaling Boost: +{((manualTalentLevels.burst >= 13 ? 3.40 : 2.88) * fightingSpirit).toFixed(1)}% ATK
                </span>
                <span>200 (Max)</span>
              </div>
            </div>
          )}
        </CollapsibleSection>

        {/* main DPS artifacts — 5 individual pieces + set builder with conflict resolution */}
        {mainChar && (
          <CollapsibleSection
            title="Main DPS Artifacts (5 Slots)"
            summary="5 slots · Set bonuses"
            accent={ACCENTS.gold}
            className="mb-5"
          >
            <ArtifactLoadoutSection
              title="Main DPS Artifacts (5 Slots)"
              pieces={mainPieces}
              onChangePieces={(next) => {
                setMainPieces(next);
              }}
              artifacts={artifacts}
              accent={ACCENTS.gold}
            />
          </CollapsibleSection>
        )}

        {/* main DPS kit tab — passive texts from the DB, default collapsed */}
        {mainChar && (
          <CollapsibleSection
            title={`${mainChar} Kit & Passives`}
            summary="Passive talents and combat descriptions"
            accent={ACCENTS.gold}
            className="mb-5"
          >
            <KitPanel charName={mainChar} accent={ACCENTS.gold} />
          </CollapsibleSection>
        )}

        {/* main DPS combat actions & states (decoupled, generic) */}
        {mainChar && (
          <CollapsibleSection
            title="Combat Actions & States"
            summary="Skill, Nightsoul, Shield & Low HP assumptions"
            accent={ACCENTS.gold}
            className="mb-5"
          >
            <CharacterActionPanel
              charName={mainChar}
              vision={mainCharData?.vision}
              isMainDps={true}
              buffList={mainBuffList}
              effectState={mainEffectState}
              onToggleStateFlag={(buffId, flag, active) => {
                setMainEffectState((prev) => {
                  const current = prev[buffId] ?? { stacks: 0, flags: {} };
                  return {
                    ...prev,
                    [buffId]: {
                      ...current,
                      flags: { ...(current.flags ?? {}), [flag]: active },
                    },
                  };
                });
              }}
              enabled={mainEnabled}
              onToggleAction={(actId, next) => {
                setMainEnabled((prev) => ({ ...prev, [actId]: next }));
              }}
              accent={ACCENTS.gold}
            />
          </CollapsibleSection>
        )}

        {/* main DPS kit / passive / constellation buffs (auto, like supports) */}
        {mainChar && mainBuffList.length > 0 && (
          <CollapsibleSection
            title="DPS Kit & Passive Buffs"
            summary={`${mainBuffList.filter((b) => !b.locked).length} / ${mainBuffList.length} active`}
            accent={ACCENTS.gold}
            className="mb-5"
          >
            <div className="genshin-frame block bg-theme-bg-secondary/50 p-4">
              <span className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] md:text-[11px] tracking-[0.2em] uppercase text-theme-text-muted">
                  DPS Kit · Passive · Weapon · Set Modifiers
                </span>
                <span className="text-[10px] text-theme-text-muted">switch off if inactive in the showcase</span>
              </span>
              <p className="text-[10px] text-theme-text-muted mb-3">
                Auto-computed from the DPS&apos;s equipped weapon, artifacts, kit and passives.
                Multiple stats from the same passive are unified with prominent stat chips and single descriptions.
              </p>
              <div className="space-y-3">
                {mainBuffList.map((b) => (
                  <BuffCard
                    key={b.id}
                    buff={b}
                    state={mainEffectState[b.id]}
                    onToggle={(on) => setMainEnabled((prev) => ({ ...prev, [b.id]: on }))}
                    onState={(id, next) =>
                      setMainEffectState((prev) => ({ ...prev, [id]: next }))
                    }
                    accent={ACCENTS.gold}
                    sourceLabel={mainChar}
                  />
                ))}
              </div>
            </div>
          </CollapsibleSection>
        )}

        {/* ===== DPS STATS — full final breakdown, 0 shown as 0 ===== */}
        {mainChar && (
          <div className="mt-5">
            <button
              type="button"
              onClick={() => setShowDpsStats((v) => !v)}
              className="genshin-frame block w-full bg-theme-bg-secondary/50 p-4 text-left"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[10px] md:text-[11px] tracking-[0.2em] uppercase text-theme-text-secondary">
                  <span style={{ color: ACCENTS.gold }} className="shrink-0">
                    <CrosshairIcon />
                  </span>
                  Final Stats
                </span>
                <span className="text-[10px] text-theme-text-muted">{showDpsStats ? "hide" : "show"}</span>
              </span>
            </button>
            {showDpsStats && (
              <div className="genshin-frame block bg-theme-bg-secondary/50 p-4 mt-2">
                <p className="text-[10px] text-theme-text-muted mb-3">
                  Everything feeding the hit: your Character Stats registry, kit toggles,
                  team buffs and food. A stat with no source stays 0 — no hidden rounding.
                </p>
                {DPS_STAT_GROUPS.map((g) => (
                  <div key={g.group} className="mb-4 last:mb-0">
                    <span className="block text-[9px] tracking-[0.25em] uppercase text-theme-text-muted mb-2">
                      {g.group}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                      {g.fields.map((f) => (
                        <StatCell
                          key={f.key}
                          label={f.label}
                          value={fmtStat(dpsStats[f.key] ?? 0, f.unit)}
                          accent={
                            f.key === "atk"
                              ? ACCENTS.gold
                              : f.key === "resShred" || f.key === "resShredPhys" || f.key === "defShred"
                                ? ACCENTS.purple
                                : undefined
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Panel>

      {/* ===== BOSS ===== */}
      <Panel delay={80}>
        <SectionTitle accent={ACCENTS.red}>Showcase Target</SectionTitle>
        <div className="max-w-md mb-6">
          <BossPicker
            value={bossId}
            bosses={SHOWCASE_BOSSES}
            onSelect={(id) => {
              setBossId(id);
              const b = SHOWCASE_BOSSES.find((x) => x.id === id);
              setStateId(b?.states[0]?.id ?? "");
              if (b?.stacks) setStacks(0);
              if (b?.coop === false) setCoopPlayers(1);
            }}
            onCustom={() => {
              setBossId("custom");
              setCoopPlayers(1);
            }}
            allowCustom
            accent={ACCENTS.red}
          />
        </div>
        {isCustomEnemy && (
          <div className="genshin-frame block bg-theme-bg-secondary/60 p-4 mb-6">
            <span className="flex items-center gap-3 text-[10px] tracking-[0.2em] uppercase text-theme-text-secondary mb-3">
              Custom Enemy
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
              {(
                [
                  { key: "pyro", label: "Pyro RES %", hint: "Pyro resistance" },
                  { key: "hydro", label: "Hydro RES %", hint: "Hydro resistance" },
                  { key: "cryo", label: "Cryo RES %", hint: "Cryo resistance" },
                  { key: "electro", label: "Electro RES %", hint: "Electro resistance" },
                  { key: "anemo", label: "Anemo RES %", hint: "Anemo resistance" },
                  { key: "geo", label: "Geo RES %", hint: "Geo resistance" },
                  { key: "dendro", label: "Dendro RES %", hint: "Dendro resistance" },
                  { key: "resPhys", label: "Phys RES %", hint: "Physical resistance" },
                  { key: "level", label: "Enemy Lv", hint: "Level for the DEF calc" },
                ] as const
              ).map((f) => {
                const val =
                  f.key === "resPhys"
                    ? customEnemy.resPhys
                    : f.key === "level"
                      ? customEnemy.level
                      : customEnemy.resMap[f.key];
                return (
                  <label key={f.key} className="block bg-theme-bg/30 p-2 border border-theme-border-light rounded">
                    <span className="block text-[9px] tracking-widest uppercase text-theme-text-muted mb-1">
                      {f.label}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={String(val)}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const num = parseFloat(e.target.value);
                        const n = Number.isFinite(num) ? num : 0;
                        setCustomEnemy((prev) =>
                          f.key === "resPhys"
                            ? { ...prev, resPhys: n }
                            : f.key === "level"
                              ? { ...prev, level: n }
                              : { ...prev, resMap: { ...prev.resMap, [f.key]: n } }
                        );
                      }}
                      title={f.hint}
                      className="w-full bg-transparent border border-theme-border px-2 py-1 text-sm font-semibold text-theme-text outline-none focus:border-genshin-accent"
                    />
                  </label>
                );
              })}
            </div>
            <p className="mt-3 text-[10px] text-theme-text-muted">
              Free-standing enemy with per-element RES, physical RES and level —
              for any non-boss target (e.g. Abyss floors, ordinary elites).
            </p>
          </div>
        )}
        <div className="grid md:grid-cols-2 gap-4 md:gap-6">
          <div className="genshin-frame block bg-theme-bg-secondary/60 p-5">
            <span className="flex items-center gap-3 text-xs md:text-sm tracking-[0.2em] uppercase text-theme-text-secondary mb-1">
              <span style={{ color: ACCENTS.purple }} className="shrink-0">
                <ShieldIcon />
              </span>
              Boss State
            </span>
            <span className="block text-[10px] md:text-[11px] text-theme-text-muted mb-4">
              {state.note}
            </span>
            <div className="flex flex-wrap gap-2">
              {boss.states.map((s) => (
                <Chip key={s.id} active={stateId === s.id} onClick={() => setStateId(s.id)}>
                  {s.name}
                </Chip>
              ))}
            </div>
          </div>

          {boss.stacks ? (
            <div className="genshin-frame block bg-theme-bg-secondary/60 p-5">
              <span className="flex items-center gap-3 text-xs md:text-sm tracking-[0.2em] uppercase text-theme-text-secondary mb-1">
                <span style={{ color: ACCENTS.gold }} className="shrink-0">
                  <StarIcon />
                </span>
                {boss.stacks.label} · +{stacks * boss.stacks.per}% DMG
              </span>
              <input
                type="range"
                min={0}
                max={boss.stacks.max}
                value={stacks}
                onChange={(e) => setStacks(parseInt(e.target.value))}
                className="w-full accent-[var(--genshin-gold)] mt-2"
              />
              <span className="block mt-1 text-right text-xs text-genshin-accent font-semibold">
                {stacks} / {boss.stacks.max} stacks
              </span>
            </div>
          ) : (
            <div className="genshin-frame block bg-theme-bg-secondary/60 p-5">
              <span className="flex items-center gap-3 text-xs md:text-sm tracking-[0.2em] uppercase text-theme-text-secondary mb-1">
                <span style={{ color: ACCENTS.red }} className="shrink-0">
                  <FlameIcon />
                </span>
                Damage Type
              </span>
              <div className="flex gap-2 mt-2">
                {(["elemental", "physical"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setDmgType(t)}
                    className={`flex-1 py-2 text-[11px] tracking-[0.2em] uppercase border transition cursor-pointer ${
                      dmgType === t
                        ? "border-genshin-accent text-genshin-accent bg-genshin-accent-soft/20"
                        : "border-theme-border text-theme-text-muted hover:text-theme-text"
                    }`}
                  >
                    {t === "elemental" ? "Elemental" : "Physical"}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Enemy aura — gates which elemental reactions can fire */}
        <div className="genshin-frame block bg-theme-bg-secondary/50 p-5 mt-4">
          <span className="flex items-center gap-3 text-xs md:text-sm tracking-[0.2em] uppercase text-theme-text-secondary mb-1">
            <span style={{ color: ACCENTS.teal }} className="shrink-0">
              <FlameIcon />
            </span>
            Enemy Aura
          </span>
          <span className="block text-[10px] md:text-[11px] text-theme-text-muted mb-3">
            The element currently attached to the enemy. Reactions must consume
            a compatible aura — changing this updates which reactions are
            available below.
          </span>
          <div className="flex flex-wrap gap-2">
            {(["none", "pyro", "hydro", "cryo", "electro", "dendro"] as AuraType[]).map((a) => (
              <Chip key={a} active={enemyAura === a} onClick={() => setEnemyAura(a)}>
                {a === "none" ? "None" : a[0].toUpperCase() + a.slice(1)}
              </Chip>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 md:grid-cols-7 gap-2 text-[10px]">
            {(["pyro", "hydro", "cryo", "electro", "anemo", "geo", "dendro"] as const).map((el) => (
              <div
                key={el}
                className="border border-theme-border-light px-2 py-1.5 text-center"
                title={`${el} RES of the current enemy`}
              >
                <span className="block text-[9px] tracking-widest uppercase text-theme-text-muted">
                  {el}
                </span>
                <span
                  className={`block font-semibold tabular-nums ${
                    mainCharData?.vision?.toLowerCase() === el
                      ? "text-genshin-accent"
                      : "text-theme-text"
                  }`}
                >
                  {enemyState.res[el]}%
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4 md:gap-6 mt-4">
          <div className="genshin-frame block bg-theme-bg-secondary/50 p-5">
            <span className="flex items-center gap-3 text-xs md:text-sm tracking-[0.2em] uppercase text-theme-text-secondary mb-1">
              <span style={{ color: ACCENTS.teal }} className="shrink-0">
                <StarIcon />
              </span>
              World Level · Enemy Level
            </span>
            <span className="block text-[10px] md:text-[11px] text-theme-text-muted mb-3">
              The enemy&apos;s level drives its DEF — higher level = harder to
              hit. Pick a world-level preset or type a custom enemy level. Boss
              HP (hits-to-kill) is set in the Co-op panel next to this one.
            </span>
            <div className="flex flex-wrap gap-2">
              {WORLD_LEVELS.map((wl) => {
                const active = isCustomLv ? false : wl.lv === 0 ? enemyLv === 0 : enemyLv === wl.lv;
                return (
                  <Chip
                    key={wl.label}
                    active={active}
                    onClick={() => {
                      setEnemyLvRaw("");
                      setEnemyLv(wl.lv);
                    }}
                    title={wl.hint}
                  >
                    {wl.label}
                  </Chip>
                );
              })}
              <Chip
                active={isCustomLv}
                onClick={() => {
                  setEnemyLvRaw("103");
                  setEnemyLv(0);
                }}
                title="Type any level — Abyss floor 12, local legends, custom fights"
              >
                Custom…
              </Chip>
            </div>
            {isCustomLv && (
              <label className="block mt-2 max-w-[120px]">
                <span className="block text-[9px] tracking-widest uppercase text-theme-text-muted mb-1">
                  Enemy Lv
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={enemyLvRaw}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setEnemyLvRaw(e.target.value)}
                  className="w-full bg-transparent border border-theme-border px-2 py-1.5 text-sm text-theme-text outline-none focus:border-genshin-accent"
                />
              </label>
            )}
            <p className="mt-2 text-[10px] text-theme-text-muted">
              Boss preset level: <span className="text-genshin-accent">Lv{state.level}</span>
              {enemyLvValue > 0 && enemyLvValue !== state.level && (
                <span className="text-theme-text-secondary">
                  {" "}→ overridden to <span className="text-genshin-accent">Lv{enemyLvValue}</span>
                </span>
              )}
            </p>
          </div>

          <div className="genshin-frame block bg-theme-bg-secondary/50 p-5">
            <span className="flex items-center gap-3 text-xs md:text-sm tracking-[0.2em] uppercase text-theme-text-secondary mb-1">
              <span style={{ color: ACCENTS.purple }} className="shrink-0">
                <ShieldIcon />
              </span>
              Co-op (boss HP pool)
            </span>
            {boss.coop === false ? (
              <>
                <span className="block text-[10px] md:text-[11px] text-theme-text-muted mb-3">
                  {state.name} is a regular overworld enemy — it cannot be
                  co-oped, so its HP pool stays solo. Only world bosses and
                  weekly-boss domains gain HP per player.
                </span>
                <span className="block text-[11px] tracking-[0.2em] uppercase text-theme-text-muted py-2 px-3 border border-theme-border-light">
                  Solo only
                </span>
              </>
            ) : (
              <>
                <span className="block text-[10px] md:text-[11px] text-theme-text-muted mb-3">
                  More players = bigger HP pool (×{COOP_HP_MULT[2]} / ×{COOP_HP_MULT[3]} /
                  ×{COOP_HP_MULT[4]}). DEF is unaffected by co-op.
                </span>
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map((n) => (
                    <button
                      key={n}
                      onClick={() => setCoopPlayers(n)}
                      className={`flex-1 py-2 text-[11px] tracking-[0.2em] uppercase border transition cursor-pointer ${
                        coopPlayers === n
                          ? "border-genshin-accent text-genshin-accent bg-genshin-accent-soft/20"
                          : "border-theme-border text-theme-text-muted hover:text-theme-text"
                      }`}
                    >
                      {n === 1 ? "Solo" : `${n}P`}
                    </button>
                  ))}
                </div>
              </>
            )}
            <label className="block mt-3">
              <span className="block text-[10px] tracking-[0.2em] uppercase text-theme-text-muted mb-1">
                Boss HP (for &quot;hits to kill&quot;)
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={bossHpRaw}
                onChange={(e) => setBossHpRaw(e.target.value)}
                className="w-full bg-transparent border border-theme-border px-3 py-2 text-sm text-theme-text outline-none focus:border-genshin-accent"
              />
            </label>
          </div>
        </div>

        {/* Reaction Selector */}
        {availableReactions.length > 0 && (
          <div className="genshin-frame block bg-theme-bg-secondary/50 p-5 mt-4">
            <span className="flex items-center gap-3 text-xs md:text-sm tracking-[0.2em] uppercase text-theme-text-secondary mb-3">
              <span style={{ color: ACCENTS.gold }} className="shrink-0">
                <FlameIcon />
              </span>
              Elemental Reaction
            </span>
            <span className="block text-[10px] md:text-[11px] text-theme-text-muted mb-3">
              Built from your team&apos;s elements + the enemy aura. The
              reaction&apos;s damage uses the <span className="text-theme-text">trigger character&apos;s</span>{" "}
              EM and level — pick who owns the trigger below.
            </span>
            <div className="flex flex-wrap gap-2">
              <Chip active={selectedReaction === ""} onClick={() => setSelectedReaction("")}>
                No Reaction
              </Chip>
              {availableReactions.map((r) => (
                <Chip
                  key={r.id}
                  active={selectedReaction === r.id}
                  onClick={() => {
                    setSelectedReaction(r.id);
                    /* default the trigger to the main DPS if its element works,
                       else the first team member whose element matches */
                    const def = getReactionById(r.id);
                    const match = triggerCandidates.find((c) => c.id === "main-dps");
                    const first = triggerCandidates[0];
                    setReactionTriggerId(
                      def && (mainCharData?.vision ?? "").toLowerCase() === def.trigger
                        ? "main-dps"
                        : match
                          ? "main-dps"
                          : first
                            ? first.id
                            : "main-dps"
                    );
                  }}
                >
                  {r.name}
                </Chip>
              ))}
            </div>
            {selectedReaction && (
              <>
                <p className="mt-3 text-[10px] text-theme-text-secondary">
                  {getReactionById(selectedReaction)?.desc}
                  <span className="text-genshin-accent">
                    {" "}· {REACTION_REGISTRY.find((r) => r.id === selectedReaction)?.category}
                  </span>
                </p>
                {triggerCandidates.length > 0 && (
                  <div className="mt-3">
                    <span className="block text-[9px] tracking-widest uppercase text-theme-text-muted mb-1.5">
                      Triggered by
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {triggerCandidates.map((c) => (
                        <Chip
                          key={c.id}
                          active={reactionTriggerId === c.id}
                          onClick={() => setReactionTriggerId(c.id)}
                        >
                          {c.name} · EM {formatNum(c.em)} · Lv{c.level}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <label className="flex items-center gap-2 text-[11px] text-theme-text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reactionEnabled}
                      onChange={(e) => setReactionEnabled(e.target.checked)}
                      className="accent-[var(--genshin-gold)]"
                    />
                    Reaction fires
                  </label>
                  {(selectedReaction === "hyperbloom" || selectedReaction === "burgeon") && (
                    <label className="flex items-center gap-2 text-[11px] text-theme-text-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reactionCore}
                        onChange={(e) => setReactionCore(e.target.checked)}
                        className="accent-[var(--genshin-gold)]"
                      />
                      Bloom core on the field
                    </label>
                  )}
                  {result?.reaction && result.reaction.id === selectedReaction && (
                    <span className="text-[10px] text-theme-text-muted tabular-nums">
                      {result.reaction.formula}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </Panel>

      {/* ===== USER-DEFINED MODIFIERS (CALCULATOR TOOL) ===== */}
      <Panel delay={90}>
        <CollapsibleSection
          title="User-Defined Modifiers"
          summary="Custom testing stat overrides & debuffs"
          accent={ACCENTS.gold}
        >
          <p className="text-sm text-theme-text-secondary leading-relaxed mb-4 pt-1">
            Calculator testing layer: inject arbitrary bonus stats or test debuffs on top of
            the calculated stats. These do not alter the character&apos;s base database values.
          </p>
          <CustomStatsEditor
            value={customStats}
            onChange={setCustomStats}
            charName={mainChar}
            baseStats={
              resolvedMain
                ? {
                    charBaseHp: resolvedMain.charBaseHp,
                    charBaseAtk: resolvedMain.charBaseAtk,
                    weaponBaseAtk: resolvedMain.weaponBaseAtk,
                    totalBaseAtk: resolvedMain.totalBaseAtk,
                    charBaseDef: resolvedMain.charBaseDef,
                    critRate: 5,
                    critDmg: 50,
                  }
                : undefined
            }
            statBreakdowns={resolvedMain?.statBreakdowns}
            accent={ACCENTS.gold}
          />
        </CollapsibleSection>
      </Panel>

      {/* ===== RESONANCE ===== */}
      <Panel delay={100}>
        <CollapsibleSection
          title="Element Resonance (auto)"
          summary={teamElements.filter(Boolean).join(" · ") || "None"}
          accent={ACCENTS.gold}
        >
          <p className="text-sm text-theme-text-secondary leading-relaxed mb-4 pt-1">
            Detected from your team:{" "}
            <span className="text-genshin-accent font-semibold">
              {teamElements.filter(Boolean).join(" · ") || "—"}
            </span>
          </p>
          {resonances.length === 0 ? (
            <p className="text-xs text-theme-text-muted">
              No resonance yet — field 2+ characters of the same element.
            </p>
          ) : (
            <div className="space-y-2">
              {resonanceBuffs.map((r) => (
                <ToggleRow
                  key={r.id}
                  id={r.id}
                  label={r.name}
                  desc={r.desc ?? ""}
                  checked={r.on}
                  onChange={(on) =>
                    setResonanceOn((prev) => ({ ...prev, [r.id]: on }))
                  }
                  accent={ACCENTS.gold}
                />
              ))}
            </div>
          )}
        </CollapsibleSection>
      </Panel>

      {/* ===== SUPPORTS ===== */}
      <Panel delay={120}>
        <SectionTitle accent={ACCENTS.purple}>Support Team</SectionTitle>
        <p className="text-sm text-theme-text-secondary leading-relaxed mb-6">
          Free-form like Genshin Optimizer — pick any character. Known kits,
          weapons and artifact sets auto-fill below (toggle off as needed — in
          the field the buff may expire). Stack as many team buffs as you want,
          including supports&apos; constellations, because showcase bugs allow buff
          stacking — you can even add extra support slots beyond the normal 3.
          Everything is toggleable.
        </p>

        {/* ===== PARTY ROLE OVERVIEW & TOOLBAR ===== */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 sm:p-4 rounded-xl border border-theme-border bg-theme-bg/85 mb-5 shadow-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-bold shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="uppercase tracking-wider">ON-FIELD:</span>
              <span className="tabular-nums font-extrabold text-sm text-emerald-200">
                {(mainChar ? 1 : 0) + getOnFieldSupportCount(effectiveMembers)} / 4
              </span>
              <span className="text-[10px] text-emerald-400/85 font-medium hidden xs:inline sm:inline">
                (1 DPS + {getOnFieldSupportCount(effectiveMembers)}/3 Supports)
              </span>
            </div>

            <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-slate-500/40 bg-slate-500/15 text-slate-300 text-xs font-bold shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
              <span className="uppercase tracking-wider">OFF-FIELD:</span>
              <span className="tabular-nums font-extrabold text-sm text-slate-100">
                {effectiveMembers.filter(
                  (m, i) => m.charName && getFieldType("support", i, m.fieldType) === "offfield"
                ).length}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={clearAllMembers}
              className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider uppercase border border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover rounded-lg transition cursor-pointer"
            >
              Clear All Supports
            </button>
            <button
              type="button"
              onClick={removeOptionalMembers}
              disabled={members.length <= 3}
              className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider uppercase border border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover rounded-lg transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Remove Optional Slots
            </button>
          </div>
        </div>

        {/* Dynamic Warning Alert Banner */}
        {roleWarningMessage && (
          <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/60 text-amber-300 text-xs flex items-center justify-between gap-3 mb-5 animate-fade-in shadow-md">
            <div className="flex items-center gap-2.5">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-amber-400 shrink-0">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span className="font-medium">{roleWarningMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setRoleWarningMessage(null)}
              className="w-6 h-6 flex items-center justify-center rounded text-amber-300/80 hover:text-amber-200 hover:bg-amber-500/20 font-bold transition cursor-pointer"
              title="Dismiss"
              aria-label="Dismiss warning"
            >
              ✕
            </button>
          </div>
        )}

        {/* Support Cards Grid (Natural Height, Items Start) */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5 items-start min-w-0">
          {effectiveMembers.map((m, idx) => (
            <SupportMemberCard
              key={m.id}
              index={idx}
              supportSlotIndex={idx}
              member={m}
              resolvedStats={resolvedSupports[idx]?.resolvedStats as unknown as Record<string, number>}
              chars={chars}
              weapons={weapons}
              artifacts={artifacts}
              weaponPassives={weaponPassives}
              memberBuffList={memberBuffList[idx] ?? []}
              elementIconsMap={elementIconsMap}
              partyTalentMods={partyTalentMods}
              accent={ACCENTS.purple}
              onSelectChar={selectSupportChar}
              onSelectWeapon={selectMemberWeapon}
              onRefinement={setMemberRefine}
              onToggleWeaponEffect={toggleMemberWeaponEffect}
              onToggleBuff={toggleMemberBuff}
              onEffectState={setMemberEffectState}
              onUpdateMember={updateMember}
              onRemoveMember={(i) => {
                if (i < 3) updateMember(i, EMPTY_MEMBER(members[i].id));
                else removeMember(i);
              }}
              onFieldTypeChange={handleFieldTypeChange}
              onSetAsDps={handleSetAsDps}
            />
          ))}
        </div>

        {/* Modernized Add Support Slot Button */}
        <button
          onClick={addMember}
          className="mt-5 w-full flex items-center justify-center gap-2 p-3.5 rounded-xl border border-dashed border-theme-border-hover hover:border-genshin-gold text-xs font-bold uppercase tracking-widest text-theme-text-muted hover:text-genshin-gold bg-theme-bg/40 hover:bg-genshin-gold/5 transition cursor-pointer"
          title="Showcase bug-stacking: add another support beyond the normal 3"
        >
          <PlusIcon /> Add Optional Support Slot
        </button>
      </Panel>

      {/* ===== TRANSFERRED BUFFS & CROSS-PARTY ROTATION SIMULATOR ===== */}
      <Panel delay={130}>
        <CollapsibleSection
          title="Transferred Buffs & Cross-Party Simulation"
          summary={`${transferredBuffs.filter((tb) => tb.active && (tb.remainingDuration ?? tb.duration) > 0).length} active · ${transferredBuffs.length} total`}
          isOpen={sectionsOpen.transferred ?? true}
          onToggle={(next) => setSectionsOpen((prev) => ({ ...prev, transferred: next }))}
          accent={ACCENTS.gold}
        >
          <p className="text-sm text-theme-text-secondary leading-relaxed mb-4 pt-1">
            Simulates rotation mechanics where a support or bench character (e.g. Furina with Key of Khaj-Nisut, Sucrose with 830 EM A4, or Charlotte with TTDS) activates a buff and swaps out. Transferred buffs remain active and attached to the target for their duration, even after the source character leaves the active party.
          </p>

          {/* Quick Snapshot Action Buttons */}
          <div className="mb-4 space-y-2">
            <span className="block text-[10px] tracking-[0.25em] uppercase text-theme-text-muted">
              Quick Transfer from Configured Characters
            </span>
            <div className="flex flex-wrap gap-2">
              {members
                .filter((m) => m.charName)
                .map((m, idx) => {
                  const res = resolvedSupports[idx];
                  const hp = res?.resolvedStats.hp ?? (m.stats?.hp || 40000);
                  const def = res?.resolvedStats.def ?? (m.stats?.def || 2000);
                  const em = res?.resolvedStats.em ?? (m.stats?.em || 800);
                  const weaponSlug = (m.weaponId || "").toLowerCase();
                  const charSlug = (m.charName || "").toLowerCase();

                  const buttons = [];

                  // 1. Key of Khaj-Nisut
                  if (weaponSlug.includes("key-of-khaj-nisut") || weaponSlug.includes("key-khaj-nisut")) {
                    const ratio = 0.002 + ((m.refinement || 1) - 1) * 0.0005;
                    const emVal = Number((hp * ratio).toFixed(1));
                    buttons.push(
                      <button
                        key={`quick-key-${m.id}`}
                        type="button"
                        onClick={() => {
                          const newBuff = createTransferredBuff(
                            m.charName,
                            "Key of Khaj-Nisut",
                            "main-dps",
                            `${m.charName} Key Grand Hymn`,
                            { em: Math.round(emVal) },
                            20,
                            `+${emVal} EM based on ${m.charName}'s ${Math.round(hp).toLocaleString()} Max HP (R${m.refinement || 1})`,
                            { stat: "hp", value: hp }
                          );
                          setTransferredBuffs((prev) => [...prev.filter((x) => x.name !== newBuff.name), newBuff]);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-genshin-gold/15 text-genshin-gold border border-genshin-gold/40 hover:bg-genshin-gold/25 transition cursor-pointer flex items-center gap-1.5"
                      >
                        <SwordIcon className="w-3.5 h-3.5 text-genshin-gold shrink-0" />
                        <span>
                          Snapshot Key EM (+{emVal} EM from {m.charName} · {Math.round(hp).toLocaleString()} HP)
                        </span>
                      </button>
                    );
                  }

                  // 2. Thrilling Tales of Dragon Slayers
                  if (weaponSlug.includes("thrilling-tales")) {
                    const atkPctVal = (m.refinement || 1) === 5 ? 48 : (m.refinement || 1) === 1 ? 24 : 24 + ((m.refinement || 1) - 1) * 6;
                    buttons.push(
                      <button
                        key={`quick-ttds-${m.id}`}
                        type="button"
                        onClick={() => {
                          const newBuff = createTransferredBuff(
                            m.charName,
                            "Thrilling Tales of Dragon Slayers",
                            "main-dps",
                            `${m.charName} TTDS Heritage`,
                            { atkPct: atkPctVal },
                            10,
                            `+${atkPctVal}% ATK transfer from ${m.charName} (R${m.refinement || 1})`
                          );
                          setTransferredBuffs((prev) => [...prev.filter((x) => x.name !== newBuff.name), newBuff]);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-genshin-accent/15 text-genshin-accent border border-genshin-accent/40 hover:bg-genshin-accent/25 transition cursor-pointer flex items-center gap-1.5"
                      >
                        <SparklesIcon className="w-3.5 h-3.5 text-genshin-accent shrink-0" />
                        <span>
                          Snapshot TTDS (+{atkPctVal}% ATK from {m.charName})
                        </span>
                      </button>
                    );
                  }

                  // 3. Peak Patrol Song
                  if (weaponSlug.includes("peak-patrol-song")) {
                    const maxBonus = 16 + ((m.refinement || 1) - 1) * 4;
                    const ratio = 0.8 + ((m.refinement || 1) - 1) * 0.2;
                    const dmgBonusVal = Math.min(maxBonus, Number(((def / 1000) * ratio).toFixed(1)));
                    buttons.push(
                      <button
                        key={`quick-peak-${m.id}`}
                        type="button"
                        onClick={() => {
                          const newBuff = createTransferredBuff(
                            m.charName,
                            "Peak Patrol Song",
                            "main-dps",
                            `${m.charName} Peak Patrol Ode`,
                            { dmgBonus: dmgBonusVal },
                            9,
                            `+${dmgBonusVal}% All Elemental DMG based on ${m.charName}'s ${Math.round(def).toLocaleString()} DEF (R${m.refinement || 1})`,
                            { stat: "def", value: def }
                          );
                          setTransferredBuffs((prev) => [...prev.filter((x) => x.name !== newBuff.name), newBuff]);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-genshin-gold/15 text-genshin-gold border border-genshin-gold/40 hover:bg-genshin-gold/25 transition cursor-pointer flex items-center gap-1.5"
                      >
                        <ShieldIcon className="w-3.5 h-3.5 text-genshin-gold shrink-0" />
                        <span>
                          Snapshot Peak Patrol (+{dmgBonusVal}% DMG from {m.charName})
                        </span>
                      </button>
                    );
                  }

                  // 4. Sucrose A4 EM Share
                  if (charSlug.includes("sucrose")) {
                    const emShare = Math.round(em * 0.20);
                    buttons.push(
                      <button
                        key={`quick-sucrose-${m.id}`}
                        type="button"
                        onClick={() => {
                          const newBuff = createTransferredBuff(
                            m.charName,
                            "Sucrose A4 (Mollis Favonius)",
                            "main-dps",
                            `${m.charName} A4 EM Share`,
                            { em: emShare },
                            8,
                            `+${emShare} EM (20% of Sucrose's ${Math.round(em)} EM)`
                          );
                          setTransferredBuffs((prev) => [...prev.filter((x) => x.name !== newBuff.name), newBuff]);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-genshin-teal/15 text-genshin-teal border border-genshin-teal/40 hover:bg-genshin-teal/25 transition cursor-pointer flex items-center gap-1.5"
                      >
                        <ElementIcon element="Anemo" size={14} />
                        <span>
                          Snapshot Sucrose A4 (+{emShare} EM from {Math.round(em)} EM)
                        </span>
                      </button>
                    );
                  }

                  // 5. Citlali C2
                  if (charSlug.includes("citlali") && m.cons[1]) {
                    buttons.push(
                      <button
                        key={`quick-citlali-c2-${m.id}`}
                        type="button"
                        onClick={() => {
                          const newBuff = createTransferredBuff(
                            m.charName,
                            "Citlali C2",
                            "main-dps",
                            "Citlali C2 (Serene Nightshade)",
                            { em: 250, resShred: 20 },
                            20,
                            "+250 EM to shielded character & -20% Cryo/Pyro RES"
                          );
                          setTransferredBuffs((prev) => [...prev.filter((x) => x.name !== newBuff.name), newBuff]);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-sky-500/15 text-sky-400 border border-sky-500/40 hover:bg-sky-500/25 transition cursor-pointer flex items-center gap-1.5"
                      >
                        <ElementIcon element="Cryo" size={14} />
                        <span>Snapshot Citlali C2 (+250 EM & -20% RES)</span>
                      </button>
                    );
                  }

                  // 6. Xilonen C2
                  if (charSlug.includes("xilonen") && m.cons[1]) {
                    buttons.push(
                      <button
                        key={`quick-xilonen-c2-${m.id}`}
                        type="button"
                        onClick={() => {
                          const newBuff = createTransferredBuff(
                            m.charName,
                            "Xilonen C2",
                            "main-dps",
                            "Xilonen C2 (Chiucue: Sinuous Steps)",
                            { atkPct: 45 },
                            15,
                            "+45% ATK for Pyro party members"
                          );
                          setTransferredBuffs((prev) => [...prev.filter((x) => x.name !== newBuff.name), newBuff]);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-amber-500/15 text-amber-400 border border-amber-500/40 hover:bg-amber-500/25 transition cursor-pointer flex items-center gap-1.5"
                      >
                        <ElementIcon element="Geo" size={14} />
                        <span>Snapshot Xilonen C2 (+45% ATK)</span>
                      </button>
                    );
                  }

                  return buttons;
                })}
            </div>
          </div>

          {/* List of Active / Inactive Transferred Buffs */}
          {transferredBuffs.length === 0 ? (
            <p className="text-xs text-theme-text-muted border border-dashed border-theme-border p-4 rounded text-center">
              No transferred buffs active. Click a quick snapshot button above to transfer a buff from a support/bench character.
            </p>
          ) : (
            <div className="space-y-2.5">
              {transferredBuffs.map((tb, i) => (
                <div
                  key={tb.id || i}
                  className={`p-3 rounded-lg border transition ${
                    tb.active
                      ? "border-genshin-gold/50 bg-theme-bg/90"
                      : "border-theme-border bg-theme-bg/40 opacity-60"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2 pb-2 border-b border-theme-border-light">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTransferredBuffs((prev) =>
                            prev.map((x, idx) => (idx === i ? { ...x, active: !x.active } : x))
                          );
                        }}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase tracking-wider transition cursor-pointer ${
                          tb.active
                            ? "bg-genshin-accent text-theme-bg"
                            : "bg-theme-bg border border-theme-border text-theme-text-muted"
                        }`}
                      >
                        {tb.active ? "Active" : "Inactive"}
                      </button>
                      <span className="font-bold text-sm text-theme-text">
                        {tb.name}
                      </span>
                      <span className="text-[10px] text-genshin-gold font-medium px-1.5 py-0.2 rounded bg-genshin-gold/10 border border-genshin-gold/30">
                        {tb.sourceCharName || "Bench"} ({tb.sourceWeaponOrKit})
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 text-[11px] text-theme-text-muted">
                        <span>Duration:</span>
                        <button
                          type="button"
                          onClick={() => {
                            setTransferredBuffs((prev) =>
                              prev.map((x, idx) =>
                                idx === i
                                  ? { ...x, remainingDuration: Math.max(0, (x.remainingDuration ?? x.duration) - 1) }
                                  : x
                              )
                            );
                          }}
                          className="w-5 h-5 flex items-center justify-center rounded border border-theme-border hover:border-theme-text text-xs"
                        >
                          -
                        </button>
                        <span className="font-bold text-theme-text tabular-nums">
                          {tb.remainingDuration ?? tb.duration}s
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setTransferredBuffs((prev) =>
                              prev.map((x, idx) =>
                                idx === i
                                  ? { ...x, remainingDuration: Math.min(x.duration * 2, (x.remainingDuration ?? x.duration) + 1) }
                                  : x
                              )
                            );
                          }}
                          className="w-5 h-5 flex items-center justify-center rounded border border-theme-border hover:border-theme-text text-xs"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setTransferredBuffs((prev) => prev.filter((_, idx) => idx !== i));
                        }}
                        className="w-6 h-6 flex items-center justify-center text-xs text-theme-text-muted hover:text-red-400 border border-theme-border rounded transition cursor-pointer"
                        title="Delete Transferred Buff"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-theme-text-secondary">
                    <span className="text-[11px] text-theme-text-muted truncate">
                      {tb.desc || "Transferred cross-party effect"}
                    </span>
                    <span className="text-genshin-accent font-bold tabular-nums">
                      {Object.entries(tb.value)
                        .map(([k, v]) => `+${v}${k === "em" || k === "atkFlat" || k === "hpFlat" || k === "defFlat" ? " " + k.toUpperCase() : "% " + k.toUpperCase()}`)
                        .join(", ")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CollapsibleSection>
      </Panel>

      {/* ===== TEAM FOOD ===== */}
      <Panel delay={140}>
        <CollapsibleSection
          title="Team Food Buffs & Potions"
          summary={`${Object.keys(foodPick).length} dishes · ${potionPick ? '1 potion' : 'no potion'}`}
          isOpen={sectionsOpen.food ?? false}
          onToggle={(next) => setSectionsOpen((prev) => ({ ...prev, food: next }))}
          accent={ACCENTS.gold}
        >
          <p className="text-sm text-theme-text-secondary leading-relaxed mb-4 pt-1">
            Like in-game, each category (Recovery / Attack / Adventure /
            Defense) holds one dish slot — the button opens every dish and you
            filter inside; picking another dish in the same category overwrites
            the old one. Potions are separate below and only apply when their
            element matches the DPS.
          </p>

          <div className="mb-3">
            <FoodPicker
              groups={foodGroups}
              value={foodPick}
              onSelect={(cat, sig) =>
                setFoodPick((prev) => ({ ...prev, [cat]: sig }))
              }
              onClear={(cat) =>
                setFoodPick((prev) => {
                  const next = { ...prev };
                  delete next[cat];
                  return next;
                })
              }
              accent={ACCENTS.gold}
              countLabel="Team Food (one dish per category)"
            />
          </div>

          <div className="mb-1">
            <p className="flex items-center gap-2 text-[11px] tracking-[0.25em] uppercase text-theme-text-muted mb-3">
              <FlameIcon />
              {FOOD_CAT_LABELS.potion} (1 slot — any element)
            </p>
            {mainCharData && (
              <p className="text-[10px] text-theme-text-muted mb-2">
                DPS element:{" "}
                <span className="text-genshin-accent">{mainCharData.vision}</span>
                {potionPick && !potionApplies && (
                  <span className="text-theme-text-secondary">
                    {" "}— selected potion is {potionElement}, it does NOT apply to
                    a {mainCharData.vision} DPS
                  </span>
                )}
              </p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {potions.map((p) => {
                const el = p.id.replace("potion-", "");
                const on = potionPick === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setPotionPick(on ? "" : p.id)}
                    title={p.desc}
                    className={`flex flex-col items-center gap-1.5 border px-2 py-2.5 text-center transition cursor-pointer ${
                      on
                        ? "border-genshin-accent bg-genshin-accent-soft/25 text-theme-text"
                        : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover hover:bg-theme-bg-secondary/30"
                    }`}
                  >
                    <FoodIcon
                      src={p.icon}
                      className="w-8 h-8 shrink-0"
                      fallback={
                        <ElementIcon
                          element={el.charAt(0).toUpperCase() + el.slice(1)}
                          icon={elementIcon(el.charAt(0).toUpperCase() + el.slice(1))}
                          size={20}
                        />
                      }
                    />
                    <span className="text-[9px] tracking-widest uppercase">
                      {el} +25%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {foodGroups.length === 0 && potions.length === 0 && (
            <p className="text-xs text-theme-text-muted">No damage-food list yet.</p>
          )}
        </CollapsibleSection>
      </Panel>

      {/* ===== RESULT ===== */}
      <Panel delay={160}>
        <SectionTitle accent={ACCENTS.gold}>Predicted Damage</SectionTitle>
        {!result || result.isCalculable === false ? (
          <div className="border border-dashed border-theme-border p-8 text-center text-theme-text-muted rounded-md my-4">
            <span className="block text-sm font-medium mb-1 text-theme-text-secondary">
              No Main DPS Selected
            </span>
            <p className="text-xs">
              Select a Main DPS character to calculate predicted damage.
            </p>
          </div>
        ) : (
          <>
            <p className="text-sm text-theme-text-secondary leading-relaxed mb-5">
              Baseline indicator:{" "}
              <span className="text-genshin-accent font-semibold uppercase tracking-widest">
                {baselineLabel}
              </span>
              — the source you picked to drive the headline numbers. Each source
              below is a separate nuke; none of them is an inflated &quot;DPS&quot;.
            </p>

            {result.expected === 0 && result.diagnosticReason && (
              <div className="mb-5 p-3 border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs rounded flex items-center gap-2">
                <span className="font-bold">Calculation Diagnostic:</span>
                <span>{result.diagnosticReason}</span>
              </div>
            )}

            <div className="grid md:grid-cols-3 gap-4 md:gap-6 mb-6">
              <StatBox
                label={`Crit Hit · ${baselineLabel}`}
                icon={<BoltIcon />}
                value={formatNum(result.critHit)}
                note={`${result.dmgBonusTotal.toFixed(0)}% DMG bonus total`}
                accent={ACCENTS.red}
                big
              />
              <StatBox
                label={`Non-Crit · ${baselineLabel}`}
                icon={<SwordIcon />}
                value={formatNum(result.nonCrit)}
                note="Before the crit multiplier"
                accent={ACCENTS.gold}
              />
              <StatBox
                label={`Avg / Hit · ${baselineLabel}`}
                icon={<CrosshairIcon />}
                value={formatNum(result.expected)}
                note={`${result.rateTotal.toFixed(0)}% CR · ${result.cdmgTotal.toFixed(0)}% CDMG`}
                accent={ACCENTS.teal}
              />
            </div>

            {/* ===== BEFORE / AFTER BUFF COMPARISON ===== */}
            {mainChar && baseResult && (
              <CollapsibleSection
                title="Before / After Buff Comparison"
                summary={`Crit: ${formatNum(baseResult.critHit)} → ${formatNum(result.critHit)} (+${formatNum(result.critHit - baseResult.critHit)})`}
                accent={ACCENTS.gold}
                className="mt-2 mb-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border border-theme-border-light pt-2">
                  <div className="px-4 py-2 border-b md:border-b-0 md:border-r border-theme-border-light">
                    <span className="block text-[9px] tracking-widest uppercase text-theme-text-muted">Stat Parameter</span>
                  </div>
                  <div className="px-4 py-2 border-b md:border-b-0 md:border-r border-theme-border-light">
                    <span className="block text-[9px] tracking-widest uppercase text-theme-text-muted">Base Solo Snapshot</span>
                  </div>
                  <div className="px-4 py-2">
                    <span className="block text-[9px] tracking-widest uppercase text-theme-text-muted">Buffed Showcase State</span>
                  </div>

                  {[
                    { label: "Total ATK", before: baseResult.totalAtk, after: result.totalAtk, isPct: false },
                    { label: "CRIT Rate", before: baseResult.rateTotal, after: result.rateTotal, isPct: true },
                    { label: "CRIT DMG", before: baseResult.cdmgTotal, after: result.cdmgTotal, isPct: true },
                    { label: "Total DMG Bonus", before: baseResult.dmgBonusTotal, after: result.dmgBonusTotal, isPct: true },
                    { label: "Non-Crit Hit", before: baseResult.nonCrit, after: result.nonCrit, isPct: false },
                    { label: "Crit DMG Nuke", before: baseResult.critHit, after: result.critHit, isPct: false },
                  ].map((row) => {
                    const diff = row.after - row.before;
                    const fmt = (v: number) => row.isPct ? `${formatNum(v)}%` : formatNum(v);
                    return (
                      <React.Fragment key={row.label}>
                        <div className="px-4 py-2 border-b border-theme-border-light text-[11px] text-theme-text-secondary font-medium">
                          {row.label}
                        </div>
                        <div className="px-4 py-2 border-b border-theme-border-light text-[11px] text-theme-text tabular-nums">
                          {fmt(row.before)}
                        </div>
                        <div className="px-4 py-2 border-b border-theme-border-light text-[11px] tabular-nums">
                          <span className="text-genshin-accent font-bold">{fmt(row.after)}</span>
                          {diff !== 0 && (
                            <span className="ml-2 text-[10px] text-genshin-gold">
                              ({diff > 0 ? "+" : ""}{fmt(diff)})
                            </span>
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </CollapsibleSection>
            )}

            {/* ===== FORENSIC DAMAGE FORMULA & EFFECT BREAKDOWN ===== */}
            <CollapsibleSection
              title="Forensic Damage Formula & Effect Breakdown"
              summary={`Total ATK: ${formatNum(result.totalStat)} · Base Mult: ${Math.round(result.damageEvent?.baseTalentMultiplier ? result.damageEvent.baseTalentMultiplier * 100 : talentMult)}% · Total DMG%: ${(result.dmgBonusTotal / 100).toFixed(2)}×`}
              accent={ACCENTS.gold}
              className="mt-2 mb-4"
            >
              <div className="space-y-1.5 text-[11px] pt-2">
                {/* Base Stat Stage */}
                <div className="flex justify-between border border-theme-border-light px-4 py-2">
                  <span className="text-theme-text-muted">
                    Base ATK (Char {resolvedMain?.charBaseAtk ?? 0} + Weapon {resolvedMain?.weaponBaseAtk ?? 0})
                  </span>
                  <span className="text-theme-text font-semibold tabular-nums">{resolvedMain?.totalBaseAtk ?? result.baseAtk}</span>
                </div>
                <div className="flex justify-between border border-theme-border-light px-4 py-2">
                  <span className="text-theme-text-muted">Flat ATK Buffs (Bennett, Sara, Citlali C1, Artifacts)</span>
                  <span className="text-theme-text font-semibold tabular-nums">+{formatNum(result.flatAtk)}</span>
                </div>
                <div className="flex justify-between border border-theme-border-light px-4 py-2">
                  <span className="text-theme-text-muted">ATK% Buffs (Resonance, Passives, Weapons, Food)</span>
                  <span className="text-theme-text font-semibold tabular-nums">+{result.atkPct.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between border border-theme-border-light bg-theme-bg-secondary/20 px-4 py-2">
                  <span className="text-theme-text-muted font-medium">Stage 1: Resolved Total ATK</span>
                  <span className="text-genshin-accent font-bold tabular-nums">{formatNum(result.totalStat)}</span>
                </div>

                {/* Talent Multiplier Stage */}
                <div className="flex justify-between border border-theme-border-light px-4 py-2">
                  <span className="text-theme-text-muted">Base Talent Multiplier ({baselineLabel})</span>
                  <span className="text-theme-text font-semibold tabular-nums">
                    {result.damageEvent?.baseTalentMultiplier ? (result.damageEvent.baseTalentMultiplier * 100).toFixed(2) : Math.round(talentMult)}%
                  </span>
                </div>
                {result.damageEvent?.fightingSpiritBonus !== undefined && result.damageEvent.fightingSpiritBonus > 0 && (
                  <div className="flex justify-between border border-red-500/30 bg-red-950/20 px-4 py-2">
                    <span className="text-genshin-gold font-medium">
                      Mavuika Fighting Spirit Scaling ({result.damageEvent.fightingSpirit} pts)
                    </span>
                    <span className="text-genshin-gold font-bold tabular-nums">
                      +{result.damageEvent.fightingSpiritBonus.toFixed(2)}% ATK
                    </span>
                  </div>
                )}

                {/* Total DMG Bonus Stage */}
                <div className="flex justify-between border border-theme-border-light px-4 py-2">
                  <span className="text-theme-text-muted">
                    Total DMG Bonus (Base 100% + {Math.max(0, result.dmgBonusTotal - 100).toFixed(1)}% bonus)
                  </span>
                  <span className="text-theme-text font-semibold tabular-nums">{(result.dmgBonusTotal / 100).toFixed(3)}×</span>
                </div>
                {result.damageEvent?.exileCurseDmgBonus !== undefined && result.damageEvent.exileCurseDmgBonus > 0 && (
                  <div className="flex justify-between border border-genshin-gold/30 bg-genshin-gold/10 px-4 py-2">
                    <span className="text-genshin-gold font-medium">
                      Exile Curse Modifier ({result.damageEvent.exileCurseStacks} stacks × 60%)
                    </span>
                    <span className="text-genshin-gold font-bold tabular-nums">
                      +{result.damageEvent.exileCurseDmgBonus}% DMG
                    </span>
                  </div>
                )}

                {/* Enemy Def & Res */}
                <div className="flex justify-between border border-theme-border-light px-4 py-2">
                  <span className="text-theme-text-muted">DEF Multiplier (Char Lv{charLv} vs Enemy Lv{result.enemyLv} − {result.damageEvent?.enemyDefenseReduction ?? 0}% Shred)</span>
                  <span className="text-theme-text font-semibold tabular-nums">×{result.defMult.toFixed(3)}</span>
                </div>
                <div className="flex justify-between border border-theme-border-light px-4 py-2">
                  <span className="text-theme-text-muted">
                    RES Multiplier (Base {result.damageEvent?.enemyResistance ?? 10}% − Shred {result.totalResShred}% = Eff {result.effRes.toFixed(1)}%)
                  </span>
                  <span className="text-theme-text font-semibold tabular-nums">×{result.resMult.toFixed(3)}</span>
                </div>

                {/* Reaction */}
                {selectedReaction && result.reaction.id === selectedReaction && (
                  <div className="flex justify-between border border-theme-border-light px-4 py-2">
                    <span className="text-theme-text-muted">
                      Reaction ({result.reaction.name})
                      <span className="ml-1 text-[9px] uppercase tracking-widest text-theme-text-muted">
                        {result.reaction.category}
                      </span>
                    </span>
                    <span className="text-genshin-accent font-semibold tabular-nums">
                      {result.reaction.formula || `×${result.reaction.mult.toFixed(3)}`}
                    </span>
                  </div>
                )}

                {/* Final Headline Values */}
                <div className="flex justify-between border border-genshin-accent/40 bg-genshin-accent-soft/10 px-4 py-2.5 mt-2">
                  <span className="text-genshin-accent font-bold">Final Crit Damage Nuke ({result.cdmgTotal.toFixed(1)}% CDMG)</span>
                  <span className="text-genshin-accent font-extrabold text-sm tabular-nums">{formatNum(result.critHit)}</span>
                </div>
                <div className="flex justify-between border border-theme-border px-4 py-2">
                  <span className="text-theme-text-muted">Expected Average Damage ({result.rateTotal.toFixed(1)}% CR)</span>
                  <span className="text-genshin-gold font-bold tabular-nums">{formatNum(result.expected)}</span>
                </div>
              </div>
            </CollapsibleSection>

            {/* ===== GENERIC DAMAGE CALCULATION BREAKDOWN (FOR ANY DPS) ===== */}
            <CollapsibleSection
              title="Damage Calculation Breakdown"
              summary={`${mainChar || "Active DPS"} · ${baselineLabel} · Final Crit: ${formatNum(result.critHit)}`}
              accent={ACCENTS.gold}
              className="mt-2 mb-4"
            >
              <div className="p-3.5 space-y-3 text-xs bg-theme-bg/80 border border-theme-border rounded-lg">
                <div className="flex items-center justify-between pb-2 border-b border-theme-border-light flex-wrap gap-2">
                  <div>
                    <span className="font-bold text-genshin-gold uppercase tracking-wider block">
                      {mainChar ? `${mainChar} Damage Pipeline Audit` : "Damage Pipeline Audit"}
                    </span>
                    <span className="text-[10px] text-theme-text-muted">
                      Source: {baselineLabel} · Character Lv. {charLvRaw || 90} C{mainCons.filter(Boolean).length} · Enemy Lv. {result.enemyLv}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-theme-text-muted block uppercase">Calculated Crit Nuke</span>
                    <span className="font-extrabold text-sm text-genshin-accent tabular-nums">
                      {formatNum(result.critHit)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Column 1: Character Stats & Multiplier Breakdown */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold tracking-wider uppercase text-theme-text-muted block">
                      1. Character Stats & Buff Layers
                    </span>
                    <div className="space-y-1 bg-theme-bg-secondary/40 p-2.5 rounded border border-theme-border-light text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Base ATK (Char {resolvedMain?.charBaseAtk ?? 0} + Weapon {resolvedMain?.weaponBaseAtk ?? 0}):</span>
                        <span className="font-bold tabular-nums">{resolvedMain?.totalBaseAtk ?? result.baseAtk}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Build / Artifact ATK Bonus:</span>
                        <span className="font-bold text-emerald-400 tabular-nums">+{Math.max(0, (resolvedMain?.resolvedStats.atk ?? result.baseAtk) - (resolvedMain?.totalBaseAtk ?? result.baseAtk))}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Active Party Flat ATK Buffs (Bennett, Food, etc.):</span>
                        <span className="font-bold text-genshin-gold tabular-nums">+{formatNum(result.flatAtk)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Active Party ATK% Buffs (TTDS, Noblesse, etc.):</span>
                        <span className="font-bold text-genshin-gold tabular-nums">+{result.atkPct.toFixed(1)}%</span>
                      </div>
                      <div className="flex justify-between border-t border-theme-border-light pt-1">
                        <span className="text-theme-text font-semibold">Resolved Combat Total ATK:</span>
                        <span className="font-bold text-genshin-accent tabular-nums">{formatNum(result.totalStat)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Resolved Elemental Mastery:</span>
                        <span className="font-bold text-genshin-teal tabular-nums">{Math.round(dpsBuffAgg.combined.em ?? 0) + (parseFloat(statRaws.em || "") || (resolvedMain?.resolvedStats.em ?? 0))} EM</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">CRIT Stats (Rate / DMG):</span>
                        <span className="font-bold tabular-nums">{result.rateTotal.toFixed(1)}% / {result.cdmgTotal.toFixed(1)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Total Elemental & Combat DMG Bonus:</span>
                        <span className="font-bold text-genshin-gold tabular-nums">{(result.dmgBonusTotal / 100).toFixed(2)}× ({result.dmgBonusTotal.toFixed(0)}%)</span>
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Enemy State & Multipliers */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold tracking-wider uppercase text-theme-text-muted block">
                      2. Enemy State, DEF & RES Multipliers
                    </span>
                    <div className="space-y-1 bg-theme-bg-secondary/40 p-2.5 rounded border border-theme-border-light text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Enemy Base DEF (500 + 5 × Lv{result.enemyLv}):</span>
                        <span className="font-bold tabular-nums">{500 + 5 * result.enemyLv}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Total Enemy DEF Reduction:</span>
                        <span className="font-bold text-purple-300 tabular-nums">-{result.damageEvent?.enemyDefenseReduction ?? 0}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">DEF Multiplier (Char Lv{charLv} vs Enemy Lv{result.enemyLv}):</span>
                        <span className="font-bold text-purple-400 tabular-nums">×{result.defMult.toFixed(4)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Enemy Base {mainCharData?.vision || "Elemental"} RES:</span>
                        <span className="font-bold tabular-nums">{result.damageEvent?.enemyResistance ?? 10}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Total Elemental RES Shred:</span>
                        <span className="font-bold text-emerald-400 tabular-nums">-{result.totalResShred}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-theme-text-muted">Effective RES & Multiplier:</span>
                        <span className="font-bold text-sky-400 tabular-nums">{result.effRes.toFixed(1)}% (×{result.resMult.toFixed(4)})</span>
                      </div>
                      <div className="flex justify-between border-t border-theme-border-light pt-1">
                        <span className="text-theme-text font-semibold">Reaction ({result.reaction.name}):</span>
                        <span className="font-bold text-amber-400 tabular-nums">
                          {selectedReaction ? `×${result.reaction.mult.toFixed(3)}` : "No Reaction (×1.000)"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Support & Debuff Contribution Audit */}
                <div className="mt-2 pt-2 border-t border-theme-border-light">
                  <span className="text-[10px] font-bold tracking-wider uppercase text-theme-text-muted block mb-1.5">
                    3. Live Support & Debuff Contribution Audit
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                    <div className="p-2 rounded bg-theme-bg/60 border border-theme-border">
                      <span className="text-theme-text-muted block font-semibold">ATK Contributions</span>
                      <span className="font-bold text-genshin-gold">+{formatNum(result.flatAtk)} Flat · +{result.atkPct.toFixed(1)}%</span>
                    </div>
                    <div className="p-2 rounded bg-theme-bg/60 border border-theme-border">
                      <span className="text-theme-text-muted block font-semibold">EM Buffs</span>
                      <span className="font-bold text-genshin-teal">+{Math.round(dpsBuffAgg.combined.em ?? 0)} EM</span>
                    </div>
                    <div className="p-2 rounded bg-theme-bg/60 border border-theme-border">
                      <span className="text-theme-text-muted block font-semibold">RES Shred</span>
                      <span className="font-bold text-sky-300">-{result.totalResShred}% RES</span>
                    </div>
                    <div className="p-2 rounded bg-theme-bg/60 border border-theme-border">
                      <span className="text-theme-text-muted block font-semibold">DEF Shred</span>
                      <span className="font-bold text-purple-300">-{result.damageEvent?.enemyDefenseReduction ?? 0}% DEF</span>
                    </div>
                  </div>
                </div>
              </div>
            </CollapsibleSection>

            {/* Per-source nuke breakdown (All active talents) */}
            <CollapsibleSection
              title="Talent Damage Breakdown"
              summary={`${result.perSource.length} active hits · Baseline: ${baseline}`}
              accent={ACCENTS.gold}
              className="mt-2 mb-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                {result.perSource.map((p) => (
                  <div
                    key={p.key}
                    className={`p-3 rounded-lg border transition ${
                      p.key === baseline
                        ? "border-genshin-gold bg-genshin-gold/10 shadow-[0_0_12px_rgba(218,178,115,0.15)]"
                        : "border-theme-border bg-theme-bg-secondary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-theme-border-light">
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-theme-text block truncate">
                          {p.label}
                        </span>
                        <span className="text-[10px] text-theme-text-muted">
                          {p.hits > 1 ? `${p.hits} hits × ` : ""}{p.mult}%
                        </span>
                      </div>
                      {p.key === baseline && (
                        <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-genshin-gold text-black uppercase tracking-wider">
                          Baseline
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="bg-theme-bg/40 p-1.5 rounded border border-theme-border-light/60">
                        <span className="text-[9px] text-theme-text-muted block uppercase tracking-wider">Crit Hit</span>
                        <span className="text-xs sm:text-sm font-bold text-genshin-accent tabular-nums">
                          {formatNum(p.critHit)}
                        </span>
                        {p.hits > 1 && (
                          <span className="text-[9px] text-theme-text-muted block">
                            Total: {formatNum(p.critHitTotal)}
                          </span>
                        )}
                      </div>

                      <div className="bg-theme-bg/40 p-1.5 rounded border border-theme-border-light/60">
                        <span className="text-[9px] text-theme-text-muted block uppercase tracking-wider">Non-Crit</span>
                        <span className="text-xs sm:text-sm font-semibold text-theme-text tabular-nums">
                          {formatNum(p.nonCrit)}
                        </span>
                        {p.hits > 1 && (
                          <span className="text-[9px] text-theme-text-muted block">
                            Total: {formatNum(p.nonCritTotal)}
                          </span>
                        )}
                      </div>

                      <div className="bg-theme-bg/40 p-1.5 rounded border border-theme-border-light/60">
                        <span className="text-[9px] text-theme-text-muted block uppercase tracking-wider">Average</span>
                        <span className="text-xs sm:text-sm font-bold text-genshin-gold tabular-nums">
                          {formatNum(p.expected)}
                        </span>
                        {p.hits > 1 && (
                          <span className="text-[9px] text-theme-text-muted block">
                            Total: {formatNum(p.expectedTotal)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CollapsibleSection>

            {/* enemy HP / hits to kill */}
            <div className="mt-4 grid sm:grid-cols-3 gap-3 text-xs">
              <div className="border border-theme-border-light px-4 py-3 flex justify-between">
                <span className="text-theme-text-muted">Enemy HP pool</span>
                <span className="text-genshin-accent font-semibold">
                  {formatNum(Math.round((parseFloat(bossHpRaw) || 0) * result.coopHpMult))}
                  {result.coopHpMult > 1 && (
                    <span className="text-[9px] text-theme-text-muted"> ×{result.coopHpMult} co-op</span>
                  )}
                </span>
              </div>
              <div className="border border-theme-border-light px-4 py-3 flex justify-between">
                <span className="text-theme-text-muted">Hits to kill (avg)</span>
                <span className="text-genshin-accent font-semibold">
                  {result.expected > 0
                    ? formatNum(Math.ceil(((parseFloat(bossHpRaw) || 0) * result.coopHpMult) / result.expected))
                    : "—"}
                </span>
              </div>
              <div className="border border-theme-border-light px-4 py-3 flex justify-between">
                <span className="text-theme-text-muted">Enemy level</span>
                <span className="text-genshin-accent font-semibold">
                  Lv{result.enemyLv === state.level ? `${state.level} (boss)` : result.enemyLv}
                </span>
              </div>
            </div>

            <MitigationRow
              defMult={result.defMult}
              resMult={result.resMult}
              resShred={result.totalResShred}
            />

            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="border border-theme-border-light px-4 py-3 flex justify-between">
                <span className="text-theme-text-muted">
                  Total{" "}
                  {result.scaleStat === "atk"
                    ? "ATK"
                    : result.scaleStat === "def"
                      ? "DEF"
                      : result.scaleStat === "hp"
                        ? "HP"
                        : "EM"}
                </span>
                <span className="text-genshin-accent font-semibold">
                  {formatNum(result.totalStat)}
                </span>
              </div>
              <div className="border border-theme-border-light px-4 py-3 flex justify-between">
                <span className="text-theme-text-muted">RES Shred</span>
                <span className="text-genshin-accent font-semibold">−{result.totalResShred.toFixed(0)}%</span>
              </div>
              <div className="border border-theme-border-light px-4 py-3 flex justify-between">
                <span className="text-theme-text-muted">Eff. RES</span>
                <span className="text-genshin-accent font-semibold">{result.effRes.toFixed(0)}%</span>
              </div>
              <div className="border border-theme-border-light px-4 py-3 flex justify-between">
                <span className="text-theme-text-muted">Buffs</span>
                <span className="text-genshin-accent font-semibold">{countActiveBuffs}</span>
              </div>
            </div>

            <div className="mt-5">
              <span className="block text-[10px] tracking-[0.25em] uppercase text-theme-text-muted mb-3">
                Received Team Buffs (net)
              </span>
              {teamBuffSummary.length === 0 ? (
                <p className="text-xs text-theme-text-muted">
                  No buffs reaching the DPS yet.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {teamBuffSummary.map((s) => (
                    <StatCell
                      key={s.key}
                      label={s.label}
                      value={`${s.value > 0 ? "+" : "−"}${formatNum(Math.abs(s.value))}${
                        s.key === "atkFlat" || s.key === "defFlat" || s.key === "hpFlat" || s.key === "em"
                          ? ""
                          : "%"
                      }`}
                      accent={ACCENTS.gold}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5">
              <span className="block text-[10px] tracking-[0.25em] uppercase text-theme-text-muted mb-3">
                Active team buff breakdown
              </span>
              {countActiveBuffs === 0 ? (
                <p className="text-xs text-theme-text-muted">
                  No team buffs yet — add supports.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedFoodCount > 0 && (
                    <p className="text-[11px] text-theme-text-secondary">
                      <span className="text-theme-text-muted uppercase tracking-widest mr-2">
                        Food:
                      </span>
                      {[
                        ...foodGroups
                          .filter((g) => Object.values(foodPick).includes(g.sig))
                          .map((g) => `${g.catLabel} (${foodDesc(g.rep)})`),
                        ...(potionPick
                          ? [
                              `${potionElement} Potion +25%${
                                potionApplies ? "" : " (element mismatch — not applied)"
                              }`,
                            ]
                          : []),
                      ].join(" · ")}
                    </p>
                  )}
                  {resonanceBuffs
                    .filter((b) => b.on && Object.keys(b.value).length > 0)
                    .map((b) => (
                      <p key={b.id} className="text-[11px] text-theme-text-secondary">
                        <span className="text-theme-text-muted uppercase tracking-widest mr-2">
                          Resonance:
                        </span>
                        {b.name} ({buffDesc(b)})
                      </p>
                    ))}
                  {transferredBuffs
                    .filter((tb) => tb.active && (tb.remainingDuration ?? tb.duration) > 0)
                    .map((tb) => (
                      <p key={tb.id} className="text-[11px] text-theme-text-secondary">
                        <span className="text-genshin-gold font-bold uppercase tracking-widest mr-2">
                          Transferred:
                        </span>
                        <span className="font-semibold text-theme-text">{tb.name}</span>
                        <span className="ml-1 text-genshin-accent font-bold">
                          ({Object.entries(tb.value)
                            .map(([k, v]) => `+${v}${k === "em" || k === "atkFlat" || k === "hpFlat" || k === "defFlat" ? " " + k.toUpperCase() : "%"}`)
                            .join(", ")})
                        </span>
                        <span className="text-theme-text-muted ml-1.5">
                          · Source: {tb.sourceCharName || "Bench"} ({tb.sourceWeaponOrKit}) · {tb.remainingDuration ?? tb.duration}s left
                        </span>
                      </p>
                    ))}
                  {memberBuffList.map(
                    (list, idx) =>
                      list.filter((b) => !b.locked).length > 0 && (
                        <p key={`auto-${idx}`} className="text-[11px] text-theme-text-secondary">
                          <span className="text-theme-text-muted uppercase tracking-widest mr-2">
                            {members[idx]?.charName ?? `Slot ${idx + 1}`}:
                          </span>
                          {list
                            .filter((b) => !b.locked)
                            .map((b) => `${b.name} ${scopeLabel(b.scope)} (${buffDesc(b)})`)
                            .join(" · ")}
                        </p>
                      )
                  )}
                  {members.map(
                    (m, idx) =>
                      m.buffs.filter((b) => b.on && Object.keys(b.value).length > 0)
                        .length > 0 && (
                        <p key={`custom-${idx}`} className="text-[11px] text-theme-text-secondary">
                          <span className="text-theme-text-muted uppercase tracking-widest mr-2">
                            {m.charName ?? `Slot ${idx + 1}`} custom:
                          </span>
                          {m.buffs
                            .filter((b) => b.on && Object.keys(b.value).length > 0)
                            .map((b) => `${b.name} ${scopeLabel(b.scope)} (${buffDesc(b)})`)
                            .join(" · ")}
                        </p>
                      )
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </Panel>

      {/* ===== CAP TARGET ===== */}
      {mainChar && result && (
        <Panel delay={200}>
          <SectionTitle accent={ACCENTS.gold}>Damage Cap Target</SectionTitle>
          <p className="text-sm text-theme-text-secondary leading-relaxed mb-4">
            Your Crit DMG is treated as <span className="text-genshin-accent font-semibold">fixed</span> at{" "}
            {result.cdmgTotal.toFixed(0)}%. To reach a cap you must raise the
            non-crit RAW damage (bigger buff stack) — that&apos;s the number below.
          </p>
          <div className="grid md:grid-cols-3 gap-4 md:gap-6">
            {caps.map(({ cap, requiredNonCrit, alreadyReached, additionalCdmg }) => (
              <div
                key={cap}
                className={`relative border px-5 py-5 ${
                  alreadyReached
                    ? "border-genshin-accent bg-genshin-accent-soft/15"
                    : "border-theme-border-light"
                }`}
              >
                <p className="text-lg md:text-xl font-extrabold tracking-wide text-theme-text mb-0.5">
                  Target {cap / 1_000_000}M
                  {alreadyReached && (
                    <span className="ml-2 text-genshin-accent">reached ✓</span>
                  )}
                </p>
                <p className="text-[9px] tracking-[0.25em] uppercase text-theme-text-muted mb-3">
                  {alreadyReached ? "cap cleared" : "damage goal"}
                </p>
                <p className="text-sm text-theme-text-secondary">
                  Required non-crit:{" "}
                  <span className="font-bold text-theme-text">
                    {formatNum(requiredNonCrit)}
                  </span>
                </p>
                <p className="text-sm text-theme-text-secondary mt-1">
                  You have:{" "}
                  <span className="font-bold text-theme-text">
                    {formatNum(result.nonCrit)}
                  </span>
                </p>
                <p className="mt-3 text-[11px] text-theme-text-muted leading-relaxed">
                  {alreadyReached
                    ? "Current crit already crosses the cap."
                    : additionalCdmg > 0 && requiredNonCrit <= result.nonCrit
                      ? `Crit alone can't reach it — add ${formatNum(additionalCdmg)}% more CDMG OR raise non-crit to ${formatNum(requiredNonCrit)}.`
                      : requiredNonCrit <= result.nonCrit
                        ? "Raise Crit DMG the rest of the way."
                        : `Need ${formatNum(requiredNonCrit - result.nonCrit)} more RAW non-crit (${result.cdmgTotal.toFixed(0)}% CDMG stays).`}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-theme-text-muted">
            Cap math uses the <span className="text-genshin-accent">{baselineLabel}</span> (baseline)
            multiplier ×{Math.round(talentMult)}%.
          </p>
        </Panel>
      )}
    </div>
  );
}

function scopeLabel(scope: BuffScope): string {
  return scope === "team" ? "[team]" : scope === "party" ? "[party]" : "[self]";
}

/** Human label for a damage-source key ("patokan"). Falls back to the source's
 *  own label (arbitrary key), so every talent row names itself. */
function baselineName(key: DamageSourceKey): string {
  if (!key || key === "burst" || key === "na" || key === "skill") {
    switch (key) {
      case "na":
        return "Normal / Charged";
      case "skill":
        return "Elemental Skill";
      case "burst":
        return "Elemental Burst";
      default:
        return key;
    }
  }
  /* kit proc / full talent-row keys carry their own human label */
  return key.replace(/^kit-/, "").replace(/[-_]/g, " ");
}

const FOOD_CAT_LABELS: Record<FoodCat, string> = {
  offensive: "Offensive",
  defensive: "Defensive",
  stamina: "Stamina / Adventure",
  elemental: "Elemental",
  cold: "Sheer Cold",
  recovery: "Recovery",
  revival: "Revival",
  potion: "Potion",
};

function foodCategory(b: BuffDef): FoodCat {
  if (b.cat) return b.cat;
  if (b.id.startsWith("potion-")) return "potion";
  /* HP / flat DEF / ER park under Defensive — the "survive & batteries"
     context, never Offensive. A dish only lands in Offensive when it
     actually changes your hit number. */
  if (b.defPct || b.defFlat || b.hpPct || b.hpFlat || b.er) return "defensive";
  if (
    b.atkFlat ||
    b.atkPct ||
    b.critRate ||
    b.critDmg ||
    b.dmgBonusPhys ||
    b.resShred ||
    b.resShredPhys ||
    b.em
  )
    return "offensive";
  if (b.dmgBonus) return "elemental";
  if (/sheer cold/i.test(b.desc ?? "")) return "cold";
  if (/reviv/i.test(b.desc ?? "")) return "revival";
  return "defensive";
}

/** Human readout of a food's damage stats. */
function foodDesc(b: BuffDef): string {
  const parts: string[] = [];
  if (b.atkFlat) parts.push(`+${formatNum(b.atkFlat)} flat ATK`);
  if (b.atkPct) parts.push(`+${formatNum(b.atkPct)}% ATK`);
  if (b.dmgBonus) parts.push(`+${formatNum(b.dmgBonus)}% DMG`);
  if (b.dmgBonusPhys) parts.push(`+${formatNum(b.dmgBonusPhys)}% Phys DMG`);
  if (b.resShred) parts.push(`−${formatNum(b.resShred)}% RES`);
  if (b.resShredPhys) parts.push(`−${formatNum(b.resShredPhys)}% Phys RES`);
  if (b.critRate) parts.push(`+${formatNum(b.critRate)}% CR`);
  if (b.critDmg) parts.push(`+${formatNum(b.critDmg)}% CDMG`);
  if (b.em) parts.push(`+${formatNum(b.em)} EM`);
  if (b.er) parts.push(`+${formatNum(b.er)}% ER`);
  if (b.defPct) parts.push(`+${formatNum(b.defPct)}% DEF`);
  if (b.defFlat) parts.push(`+${formatNum(b.defFlat)} flat DEF`);
  if (b.hpPct) parts.push(`+${formatNum(b.hpPct)}% Max HP`);
  if (b.hpFlat) parts.push(`+${formatNum(b.hpFlat)} flat Max HP`);
  if (b.defShred) parts.push(`−${formatNum(b.defShred)}% DEF`);
  return parts.join(", ") || b.name;
}

function categoryLabel(b: BuffDef): string {
  const parts: string[] = [];
  if (b.atkFlat) parts.push(`+${formatNum(b.atkFlat)} ATK`);
  if (b.atkPct) parts.push(`+${formatNum(b.atkPct)}% ATK`);
  if (b.dmgBonus) parts.push(`+${formatNum(b.dmgBonus)}% DMG`);
  if (b.dmgBonusPhys) parts.push(`+${formatNum(b.dmgBonusPhys)}% Phys DMG`);
  if (b.resShred) parts.push(`−${formatNum(b.resShred)}% RES`);
  if (b.resShredPhys) parts.push(`−${formatNum(b.resShredPhys)}% Phys RES`);
  if (b.critRate) parts.push(`+${formatNum(b.critRate)}% CR`);
  if (b.critDmg) parts.push(`+${formatNum(b.critDmg)}% CDMG`);
  if (b.em) parts.push(`+${formatNum(b.em)} EM`);
  if (b.er) parts.push(`+${formatNum(b.er)}% ER`);
  if (b.defPct) parts.push(`+${formatNum(b.defPct)}% DEF`);
  if (b.defFlat) parts.push(`+${formatNum(b.defFlat)} DEF`);
  if (b.hpPct) parts.push(`+${formatNum(b.hpPct)}% Max HP`);
  if (b.hpFlat) parts.push(`+${formatNum(b.hpFlat)} Max HP`);
  if (b.defShred) parts.push(`−${formatNum(b.defShred)}% DEF`);
  return parts.join(", ") || b.name;
}
