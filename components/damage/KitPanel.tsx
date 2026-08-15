"use client";

import { useEffect, useState } from "react";
import { FlagIcon, SwordIcon, StarIcon } from "@/components/damage/ui";
import type { PassiveEntry } from "@/app/api/passives/route";
import type { TalentSkill } from "@/app/api/talents/route";
import type { ConstellationEntry } from "@/app/api/constellations/route";

type KitTag = "exploration" | "party" | "on-field" | "off-field" | "self";

const TAG_STYLES: Record<KitTag, string> = {
  exploration: "text-genshin-gold border-genshin-gold/40 bg-genshin-gold/10",
  party: "text-genshin-accent border-genshin-accent/40 bg-genshin-accent/10",
  "on-field": "text-genshin-gold border-genshin-gold/40 bg-genshin-gold/10",
  "off-field": "text-theme-text-secondary border-theme-border-hover bg-theme-bg-secondary/60",
  self: "text-theme-text-muted border-theme-border bg-theme-bg-secondary/40",
};

function tagsOf(p: PassiveEntry): KitTag[] {
  const tags: KitTag[] = [];
  if (p.isExploration) return ["exploration"];
  const t = (p.text + " " + p.name).toLowerCase();
  if (/(stamina|sprint|swim|swimming|climb|glide|gliding|synthes|an[ \u00a0]?alchem|craft|forg|expedition|cooking|movement speed)/.test(t))
    tags.push("exploration");
  if (/(all party members|nearby characters|your party|party members|nearby party|all allies)/.test(t))
    tags.push("party");
  if (/(active character|active member|on the field|on-field|elemental reaction you trigger|active party)/.test(t))
    tags.push("on-field");
  else if (/(off the field|off-field|unaided in combat|not on the field)/.test(t))
    tags.push("off-field");
  if (tags.length === 0) tags.push("self");
  return tags;
}

const SKILL_CATEGORY_LABELS: Record<string, string> = {
  combat1: "Normal · Charged · Plunging Attack",
  combat2: "Elemental Skill",
  combat3: "Elemental Burst",
};

/**
 * Full Character Kit & Passive viewer:
 * Displays complete descriptions for Normal/Charged/Plunge, Elemental Skill,
 * Elemental Burst, Passive 1, Passive 2, Utility Passives, and Constellations (C1-C6).
 */
export function KitPanel({
  charName,
  accent = "var(--genshin-gold)",
  title = "Full Character Kit & Passives",
}: {
  charName: string;
  accent?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"passives" | "skills" | "constellations">("passives");
  const [passives, setPassives] = useState<PassiveEntry[]>([]);
  const [skills, setSkills] = useState<TalentSkill[]>([]);
  const [constellations, setConstellations] = useState<ConstellationEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!charName) {
      setPassives([]);
      setSkills([]);
      setConstellations([]);
      return;
    }
    let alive = true;
    setLoading(true);

    Promise.all([
      fetch(`/api/passives?char=${encodeURIComponent(charName)}`).then((r) => (r.ok ? r.json() : { passives: [] })),
      fetch(`/api/talents?char=${encodeURIComponent(charName)}`).then((r) => (r.ok ? r.json() : { talents: [] })),
      fetch(`/api/constellations?char=${encodeURIComponent(charName)}`).then((r) => (r.ok ? r.json() : { constellations: [] })),
    ])
      .then(([pRes, tRes, cRes]) => {
        if (!alive) return;
        setPassives(pRes.passives ?? []);
        setSkills(tRes.talents ?? []);
        setConstellations(cRes.constellations ?? []);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [charName]);

  if (!charName) return null;

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="genshin-frame block w-full bg-theme-bg-secondary/50 p-3 text-left transition cursor-pointer hover:bg-theme-bg-secondary/70"
        aria-expanded={open}
      >
        <span className="flex items-center justify-between gap-2">
          <span
            className="flex items-center gap-2 text-[10px] md:text-[11px] tracking-[0.2em] uppercase font-semibold"
            style={{ color: accent }}
          >
            <FlagIcon />
            {title}
          </span>
          <span className="flex items-center gap-2">
            {!open && (
              <span className="text-[9px] text-theme-text-muted">
                {passives.length} passives · {skills.length} skills · {constellations.length} cons
              </span>
            )}
            <span className="text-[10px] text-theme-text-muted">{open ? "−" : "+"}</span>
          </span>
        </span>
      </button>

      {open && (
        <div className="genshin-frame block bg-theme-bg-secondary/50 p-4 mt-1.5 space-y-4">
          {/* Sub-tab navigation */}
          <div className="flex items-center gap-1.5 border-b border-theme-border pb-2.5">
            <button
              type="button"
              onClick={() => setTab("passives")}
              className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider rounded transition cursor-pointer ${
                tab === "passives"
                  ? "bg-genshin-gold/20 text-genshin-gold border border-genshin-gold/50"
                  : "text-theme-text-muted hover:text-theme-text"
              }`}
            >
              Passives ({passives.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("skills")}
              className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider rounded transition cursor-pointer ${
                tab === "skills"
                  ? "bg-genshin-accent/20 text-genshin-accent border border-genshin-accent/50"
                  : "text-theme-text-muted hover:text-theme-text"
              }`}
            >
              Combat Skills ({skills.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("constellations")}
              className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider rounded transition cursor-pointer ${
                tab === "constellations"
                  ? "bg-genshin-purple/20 text-purple-400 border border-purple-500/50"
                  : "text-theme-text-muted hover:text-theme-text"
              }`}
            >
              Constellations ({constellations.length})
            </button>
          </div>

          {loading && (
            <p className="text-xs text-theme-text-muted py-2">Loading character data…</p>
          )}

          {/* PASSIVES TAB */}
          {!loading && tab === "passives" && (
            <div className="space-y-3">
              {passives.length === 0 ? (
                <p className="text-xs text-theme-text-muted">No passive data available.</p>
              ) : (
                passives.map((p, i) => {
                  const tags = tagsOf(p);
                  return (
                    <div key={p.key || i} className="p-3 bg-theme-bg/60 border border-theme-border-light rounded space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold tracking-widest uppercase text-genshin-gold">
                            {p.key === "passive1"
                              ? "Ascension 1 Passive"
                              : p.key === "passive2"
                                ? "Ascension 4 Passive"
                                : p.key === "passive3"
                                  ? "Utility Passive"
                                  : `Passive ${i + 1}`}
                          </span>
                          <span className="text-xs font-bold text-theme-text">
                            {p.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {tags.map((tag) => (
                            <span
                              key={tag}
                              className={`px-1.5 py-0.2 text-[8px] font-semibold tracking-widest uppercase border rounded ${TAG_STYLES[tag]}`}
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-theme-text-secondary leading-relaxed whitespace-pre-line">
                        {p.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* COMBAT SKILLS TAB */}
          {!loading && tab === "skills" && (
            <div className="space-y-3">
              {skills.length === 0 ? (
                <p className="text-xs text-theme-text-muted">No combat skill data available.</p>
              ) : (
                skills.map((s) => (
                  <div key={s.key} className="p-3 bg-theme-bg/60 border border-theme-border-light rounded space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold tracking-widest uppercase text-genshin-accent">
                          {SKILL_CATEGORY_LABELS[s.key] || s.key}
                        </span>
                        <span className="text-xs font-bold text-theme-text">
                          {s.name}
                        </span>
                      </div>
                    </div>
                    {s.description && (
                      <p className="text-xs text-theme-text-secondary leading-relaxed whitespace-pre-line">
                        {s.description}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* CONSTELLATIONS TAB */}
          {!loading && tab === "constellations" && (
            <div className="space-y-3">
              {constellations.length === 0 ? (
                <p className="text-xs text-theme-text-muted">No constellation data available.</p>
              ) : (
                constellations.map((c) => (
                  <div key={c.level} className="p-3 bg-theme-bg/60 border border-theme-border-light rounded space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      {c.icon && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={c.icon}
                          alt=""
                          className="w-7 h-7 rounded bg-theme-bg-secondary object-cover shrink-0"
                          loading="lazy"
                        />
                      )}
                      <div>
                        <span className="text-[10px] font-bold tracking-widest uppercase text-purple-400 block">
                          Constellation {c.level}
                        </span>
                        <span className="text-xs font-bold text-theme-text">
                          {c.name}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-theme-text-secondary leading-relaxed whitespace-pre-line pl-1">
                      {c.description}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}