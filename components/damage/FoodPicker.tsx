"use client";

import { useMemo, useState, type ReactNode } from "react";
import { PickerModal } from "@/components/damage/PickerModal";
import { FoodIcon } from "@/components/damage/FoodIcon";
import {
  PotionIcon,
  SwordIcon,
  ShieldIcon,
  StarIcon,
  CrosshairIcon,
  FlameIcon,
  BoltIcon,
} from "@/components/damage/ui";
import type { BuffDef } from "@/lib/damage";

type FoodGroup = {
  sig: string;
  defs: BuffDef[];
  rep: BuffDef;
  cat: string;
  catLabel: string;
  desc: string;
};

const CAT_ORDER = [
  "offensive",
  "defensive",
  "stamina",
  "elemental",
  "cold",
  "recovery",
  "revival",
  "potion",
];

/** Buff stats foods can carry — the "filter by exact buff value" chips.
    Each chip knows its context so Attack shows ATK/CRIT and Defense shows
    DEF/HP/ER. */
const STAT_FILTERS: {
  key: keyof BuffDef;
  label: string;
  icon: ReactNode;
  match: string;
  ctx: "attack" | "defense";
}[] = [
  { key: "atkFlat", label: "ATK", icon: <SwordIcon />, match: "", ctx: "attack" },
  { key: "atkPct", label: "ATK%", icon: <SwordIcon />, match: "%", ctx: "attack" },
  { key: "critRate", label: "CR", icon: <CrosshairIcon />, match: "%", ctx: "attack" },
  { key: "critDmg", label: "CDMG", icon: <CrosshairIcon />, match: "%", ctx: "attack" },
  { key: "em", label: "EM", icon: <FlameIcon />, match: "", ctx: "attack" },
  { key: "defPct", label: "DEF%", icon: <ShieldIcon />, match: "%", ctx: "defense" },
  { key: "defFlat", label: "DEF", icon: <ShieldIcon />, match: "", ctx: "defense" },
  { key: "hpPct", label: "HP%", icon: <StarIcon />, match: "%", ctx: "defense" },
  { key: "hpFlat", label: "HP", icon: <StarIcon />, match: "", ctx: "defense" },
  { key: "er", label: "ER", icon: <BoltIcon />, match: "%", ctx: "defense" },
];

/**
 * One button opens EVERY food dish in a single popup, with category filter
 * chips inside. Each category holds one slot (in-game rules): picking a dish
 * in a category already carrying a selection replaces it. Potions live in
 * their own picker (separate UI).
 */
export function FoodPicker({
  groups,
  value,
  onSelect,
  onClear,
  accent,
  countLabel = "Team Food",
}: {
  groups: FoodGroup[];
  /** Selected group signature per category, keyed by category. */
  value: Record<string, string>;
  onSelect: (cat: string, sig: string) => void;
  onClear: (cat: string) => void;
  accent: string;
  countLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [catFilter, setCatFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [statFilter, setStatFilter] = useState<{
    key: keyof BuffDef;
    value: number;
  } | null>(null);

  const cats = useMemo(
    () =>
      CAT_ORDER.filter((c) => groups.some((g) => g.cat === c)),
    [groups]
  );

  /** unique buff values present in the list, per stat key */
  const statValues = useMemo(() => {
    const map = new Map<keyof BuffDef, Set<number>>();
    for (const g of groups) {
      for (const f of STAT_FILTERS) {
        const v = g.rep[f.key];
        if (typeof v === "number" && v > 0) {
          if (!map.has(f.key)) map.set(f.key, new Set());
          map.get(f.key)!.add(v);
        }
      }
    }
    const out: Record<string, number[]> = {};
    for (const [k, set] of map) out[k] = [...set].sort((a, b) => a - b);
    return out;
  }, [groups]);

  const selected = useMemo(
    () =>
      Object.entries(value)
        .map(([cat, sig]) => ({
          cat,
          group: groups.find((g) => g.sig === sig),
        }))
        .filter((x) => !!x.group),
    [groups, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter(
      (g) =>
        (catFilter === "all" || g.cat === catFilter) &&
        (!statFilter ||
          (typeof g.rep[statFilter.key] === "number" &&
            g.rep[statFilter.key] === statFilter.value)) &&
        (!q ||
          g.catLabel.toLowerCase().includes(q) ||
          g.desc.toLowerCase().includes(q) ||
          g.defs.some((d) => d.name.toLowerCase().includes(q)))
    );
  }, [groups, catFilter, query, statFilter]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="genshin-frame block w-full bg-theme-bg-secondary/50 p-4 text-left transition hover:shadow-[0_0_0_1px_var(--genshin-gold)] cursor-pointer"
      >
        <span className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] md:text-[11px] tracking-[0.2em] uppercase text-theme-text-muted">
            {countLabel}
          </span>
          <span className="text-[10px] text-theme-text-muted">▾</span>
        </span>
        {selected.length > 0 ? (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {selected.map(({ cat, group }) => (
              <span key={cat} className="flex items-center gap-2">
                <FoodIcon
                  src={group!.rep.icon}
                  className="w-6 h-6 shrink-0"
                  fallback={<PotionIcon />}
                />
                <span className="text-[10px] text-theme-text-secondary break-words font-medium">
                  {group!.catLabel}
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClear(cat);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      onClear(cat);
                    }
                  }}
                  aria-label="Clear this dish"
                  className="text-theme-text-muted/60 hover:text-theme-text cursor-pointer shrink-0 leading-none"
                >
                  ×
                </span>
              </span>
            ))}
          </span>
        ) : (
          <span className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-md flex items-center justify-center bg-theme-bg-secondary ring-1 ring-theme-border-hover shrink-0">
              <PotionIcon />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold truncate text-theme-text-muted">
                Pick your food…
              </span>
              <span className="block text-[10px] text-theme-text-muted truncate">
                {groups.length} dish{groups.length === 1 ? "" : "es"} · one per category
              </span>
            </span>
          </span>
        )}
      </button>

      <PickerModal
        open={open}
        title="Team Food · all dishes"
        accent={accent}
        onClose={() => setOpen(false)}
        search={
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dish (name or effect)…"
            className="w-full bg-transparent border border-theme-border px-3 py-2 text-sm text-theme-text outline-none focus:border-genshin-accent"
          />
        }
        filters={
          <>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCatFilter("all")}
                className={`px-2.5 py-1.5 text-[10px] tracking-widest uppercase border transition cursor-pointer ${
                  catFilter === "all"
                    ? "border-genshin-accent text-genshin-accent bg-genshin-accent-soft/20"
                    : "border-theme-border text-theme-text-muted hover:text-theme-text"
                }`}
              >
                All ({groups.length})
              </button>
              {cats.map((c) => {
                const n = groups.filter((g) => g.cat === c).length;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatFilter(c)}
                    className={`px-2.5 py-1.5 text-[10px] tracking-widest uppercase border transition cursor-pointer ${
                      catFilter === c
                        ? "border-genshin-accent text-genshin-accent bg-genshin-accent-soft/20"
                        : "border-theme-border text-theme-text-muted hover:text-theme-text"
                    }`}
                  >
                    {c} ({n})
                  </button>
                );
              })}
            </div>
            <div className="pt-1">
              <span className="block text-[9px] tracking-[0.25em] uppercase text-theme-text-muted mb-2">
                Filter by exact buff value
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStatFilter(null)}
                  className={`px-2 py-1 text-[9px] tracking-widest uppercase border transition cursor-pointer ${
                    statFilter === null
                      ? "border-genshin-accent text-genshin-accent bg-genshin-accent-soft/20"
                      : "border-theme-border text-theme-text-muted hover:text-theme-text"
                  }`}
                >
                  Any buff
                </button>
                {STAT_FILTERS.filter(
                      (f) =>
                        catFilter === "all" ||
                        (catFilter === "offensive" && f.ctx === "attack") ||
                        (catFilter === "defensive" && f.ctx === "defense")
                    ).map((f) => {
                  const values = statValues[f.key] ?? [];
                  if (values.length === 0) return null;
                  const active = statFilter?.key === f.key;
                  return (
                    <span key={f.key} className="inline-flex flex-wrap items-center gap-1">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[9px] tracking-widest uppercase border cursor-pointer transition ${
                          active
                            ? "border-genshin-accent text-genshin-accent bg-genshin-accent-soft/20"
                            : "border-theme-border text-theme-text-muted hover:text-theme-text"
                        }`}
                        onClick={() => setStatFilter((cur) =>
                          cur?.key === f.key ? null : { key: f.key, value: values[0] }
                        )}
                      >
                        {f.icon}
                        {f.label}
                      </span>
                      {active && (
                        <span className="inline-flex flex-wrap gap-1">
                          {values.map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => {
                                if (statFilter?.value === v) setStatFilter(null);
                                else setStatFilter({ key: f.key, value: v });
                              }}
                              className={`px-1.5 py-0.5 text-[9px] tabular-nums border transition cursor-pointer ${
                                statFilter?.value === v
                                  ? "border-genshin-accent text-genshin-accent bg-genshin-accent-soft/20"
                                  : "border-theme-border text-theme-text-muted hover:text-theme-text"
                              }`}
                            >
                              {v}
                              {f.match}
                            </button>
                          ))}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          </>
        }
      >
        <p className="text-[10px] text-theme-text-muted mb-3">
          Each category holds one slot — picking another dish in the same
          category replaces the old one.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {filtered.map((g) => {
            const allCats = new Set(g.defs.map((d) => d.cat ?? g.cat));
            const on = Object.keys(value).some((c) => allCats.has(c) && value[c] === g.sig);
            return (
              <button
                key={g.sig}
                type="button"
                onClick={() => {
                  onSelect(g.cat, g.sig);
                  setOpen(false);
                }}
                title={g.defs.map((d) => `${d.name} — ${foodDesc(d)}`).join("\n")}
                className={`flex items-start gap-2.5 border px-2.5 py-2 text-left transition cursor-pointer ${
                  on
                    ? "border-genshin-accent bg-genshin-accent-soft/25 text-theme-text"
                    : dishHasBuff(g.rep)
                      ? "border-genshin-accent/40 text-theme-text hover:text-theme-text hover:border-theme-border-hover hover:bg-theme-bg-secondary/30"
                      : "border-theme-border text-theme-text-muted hover:text-theme-text hover:border-theme-border-hover hover:bg-theme-bg-secondary/30"
                }`}
              >
                <FoodIcon
                  src={g.rep.icon}
                  className="w-8 h-8 shrink-0"
                  fallback={<PotionIcon />}
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="block text-xs truncate">{g.catLabel}</span>
                    {dishHasBuff(g.rep) && (
                      <span
                        className="shrink-0 px-1 py-0.5 text-[8px] font-bold tracking-widest uppercase"
                        style={{ color: accent, backgroundColor: `${accent}22` }}
                        title="This dish gives a buff"
                      >
                        Buff
                      </span>
                    )}
                  </span>
                  <span className="flex flex-wrap items-center gap-1 mt-0.5">
                    {dishBuffTypes(g.rep).map((t) => (
                      <span
                        key={t}
                        className="px-1 py-px text-[8px] font-semibold tracking-widest uppercase border border-theme-border text-theme-text-secondary"
                      >
                        {t}
                      </span>
                    ))}
                  </span>
                  <span className="flex flex-wrap items-center gap-1 mt-0.5">
                    {foodEffectGroups(g.rep).map((grp) => (
                      <span
                        key={grp}
                        className="px-1 py-px text-[8px] font-semibold tracking-widest uppercase"
                        style={{ color: accent, backgroundColor: `${accent}1a` }}
                      >
                        {grp}
                      </span>
                    ))}
                  </span>
                  <span className="block text-[9px] text-theme-text-secondary leading-tight mt-0.5 line-clamp-2">
                    {g.desc}
                  </span>
                  <span className="block text-[9px] text-theme-text-muted truncate mt-0.5">
                    {FOOD_CAT_SHORT[g.cat] ?? g.cat} · {g.defs.length} dish
                    {g.defs.length > 1 ? "es" : ""}
                    {on ? " · active" : ""}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {filtered.length === 0 && (
          <p className="text-sm text-theme-text-muted mt-2">
            No dishes match that filter.
          </p>
        )}
      </PickerModal>
    </>
  );
}

const FOOD_CAT_SHORT: Record<string, string> = {
  offensive: "Offensive",
  defensive: "Defensive",
  stamina: "Stamina / Adventure",
  elemental: "Elemental",
  cold: "Sheer Cold",
  recovery: "Recovery",
  revival: "Revival",
  potion: "Potion",
};

/** True when the dish actually modifies a stat — used to highlight it. */
function dishHasBuff(b: BuffDef): boolean {
  return !!(
    b.atkFlat ||
    b.atkPct ||
    b.critRate ||
    b.critDmg ||
    b.em ||
    b.er ||
    b.defPct ||
    b.defFlat ||
    b.hpPct ||
    b.hpFlat ||
    b.dmgBonus ||
    b.dmgBonusPhys ||
    b.resShred ||
    b.resShredPhys ||
    b.defShred
  );
}

/** Stat types this dish actually gives — shown as chips on every food card,
 *  so a Defense dish with ER reads "DEF · HP · ER", not just a name. */
function dishBuffTypes(b: BuffDef): string[] {
  const types: string[] = [];
  if (b.atkFlat || b.atkPct) types.push("ATK");
  if (b.critRate) types.push("CR");
  if (b.critDmg) types.push("CD");
  if (b.dmgBonus || b.dmgBonusPhys) types.push("DMG");
  if (b.em) types.push("EM");
  if (b.er) types.push("ER");
  if (b.defPct || b.defFlat) types.push("DEF");
  if (b.hpPct || b.hpFlat) types.push("HP");
  return types;
}

/** Mechanic groups a dish belongs to, read from its real effect text/stats —
 *  shown as highlight badges (Offensive / Defensive / Stamina / Elemental /
 *  Cold / Recovery / Revival), independent of its picker category slot. */
function foodEffectGroups(b: BuffDef): string[] {
  const d = (b.desc || "").toLowerCase();
  const groups: string[] = [];
  if (/sheer cold/.test(d)) groups.push("Cold");
  if (/reviv/i.test(d)) groups.push("Revival");
  if (/(stamina|sprint|swim|climb|glid|run)/.test(d)) groups.push("Stamina");
  if (/(restores|heal|recover)/.test(d)) groups.push("Recovery");
  const hasOffensive = !!(
    b.atkFlat ||
    b.atkPct ||
    b.critRate ||
    b.critDmg ||
    b.em ||
    b.resShred ||
    b.resShredPhys
  );
  const hasDefensive = !!(b.defPct || b.defFlat || b.hpPct || b.hpFlat || b.er);
  if (b.dmgBonus && !hasDefensive) groups.push("Elemental");
  if (b.dmgBonusPhys) groups.push("Elemental");
  if (hasOffensive) groups.push("Offensive");
  if (hasDefensive) groups.push("Defensive");
  if (groups.length === 0 && (hasOffensive || hasDefensive)) groups.push("Offensive");
  return groups;
}

function foodDesc(b: BuffDef): string {
  const parts: string[] = [];
  if (b.atkFlat) parts.push(`+${b.atkFlat} ATK`);
  if (b.atkPct) parts.push(`+${b.atkPct}% ATK`);
  if (b.dmgBonus) parts.push(`+${b.dmgBonus}% DMG`);
  if (b.dmgBonusPhys) parts.push(`+${b.dmgBonusPhys}% Phys DMG`);
  if (b.resShred) parts.push(`−${b.resShred}% RES`);
  if (b.resShredPhys) parts.push(`−${b.resShredPhys}% Phys RES`);
  if (b.critRate) parts.push(`+${b.critRate}% CR`);
  if (b.critDmg) parts.push(`+${b.critDmg}% CDMG`);
  if (b.em) parts.push(`+${b.em} EM`);
  if (b.er) parts.push(`+${b.er}% ER`);
  if (b.defPct) parts.push(`+${b.defPct}% DEF`);
  if (b.defFlat) parts.push(`+${b.defFlat} DEF`);
  if (b.hpPct) parts.push(`+${b.hpPct}% Max HP`);
  if (b.hpFlat) parts.push(`+${b.hpFlat} Max HP`);
  return parts.join(", ") || b.name;
}