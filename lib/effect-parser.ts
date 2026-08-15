import type { AggregatedBuffs } from "@/lib/damage";
import type {
  Effect,
  EffectConditionInfo,
  EffectOperationType,
  EffectParseStatus,
  EffectStackMeta,
  EffectStatKey,
  EffectTargetType,
} from "@/lib/effects";

/**
 * Parsed effect from a description string
 */
export interface ParsedEffect {
  stat: EffectStatKey;
  operation: EffectOperationType;
  value: number;
  valueType: "flat" | "percent";
  target: EffectTargetType;
  condition?: string;
  description: string;
  stacks?: EffectStackMeta;
  conditionInfo?: EffectConditionInfo;
  cooldown?: { seconds: number; sourceText?: string };
  durationInfo?: { seconds: number; sourceText?: string };
  trigger?: string;
  parseStatus?: EffectParseStatus;
}

/**
 * Stat name aliases mapping text variants to canonical stat keys
 */
const STAT_ALIASES: Record<string, EffectStatKey> = {
  "atk": "atkFlat",
  "attack": "atkFlat",
  "base atk": "atkFlat",
  "flat atk": "atkFlat",
  "atk%": "atkPct",
  "atk bonus": "atkPct",
  "attack%": "atkPct",
  "hp": "hpFlat",
  "max hp": "hpFlat",
  "flat hp": "hpFlat",
  "hp%": "hpPct",
  "hp bonus": "hpPct",
  "def": "defFlat",
  "defense": "defFlat",
  "flat def": "defFlat",
  "def%": "defPct",
  "def bonus": "defPct",
  "defense%": "defPct",
  "em": "em",
  "elemental mastery": "em",
  "er": "er",
  "energy recharge": "er",
  "crit rate": "critRate",
  "cr": "critRate",
  "crit rate%": "critRate",
  "crit dmg": "critDmg",
  "cd": "critDmg",
  "crit damage": "critDmg",
  "crit dmg%": "critDmg",
  "dmg": "dmgBonus",
  "dmg%": "dmgBonus",
  "damage": "dmgBonus",
  "damage bonus": "dmgBonus",
  "elem dmg": "dmgBonus",
  "elemental dmg": "dmgBonus",
  "elemental dmg bonus": "dmgBonus",
  "all dmg": "dmgBonus",
  "phys dmg": "dmgBonusPhys",
  "physical dmg": "dmgBonusPhys",
  "physical dmg bonus": "dmgBonusPhys",
  "pyro dmg": "dmgBonusPyro",
  "pyro dmg bonus": "dmgBonusPyro",
  "hydro dmg": "dmgBonusHydro",
  "hydro dmg bonus": "dmgBonusHydro",
  "cryo dmg": "dmgBonusCryo",
  "cryo dmg bonus": "dmgBonusCryo",
  "electro dmg": "dmgBonusElectro",
  "electro dmg bonus": "dmgBonusElectro",
  "anemo dmg": "dmgBonusAnemo",
  "anemo dmg bonus": "dmgBonusAnemo",
  "geo dmg": "dmgBonusGeo",
  "geo dmg bonus": "dmgBonusGeo",
  "dendro dmg": "dmgBonusDendro",
  "dendro dmg bonus": "dmgBonusDendro",
  "res shred": "resShred",
  "res reduction": "resShred",
  "resistance shred": "resShred",
  "res": "resShred",
  "phys res shred": "resShredPhys",
  "physical res shred": "resShredPhys",
  "physical resistance shred": "resShredPhys",
  "def shred": "defShred",
  "def reduction": "defShred",
  "defense shred": "defShred",
  "na dmg": "dmgBonus",
  "normal attack dmg": "dmgBonus",
  "attack dmg": "dmgBonus",
  "attack damage": "dmgBonus",
  "plunging attack dmg": "dmgBonus",
  "ca dmg": "dmgBonus",
  "charged attack dmg": "dmgBonus",
  "skill dmg": "dmgBonus",
  "elemental skill dmg": "dmgBonus",
  "burst dmg": "dmgBonus",
  "elemental burst dmg": "dmgBonus",
  "talent na": "talent_na",
  "talent skill": "talent_skill",
  "talent burst": "talent_burst",
  "normal attack level": "talent_na",
  "skill level": "talent_skill",
  "burst level": "talent_burst",
  "reaction dmg": "reactionBonus",
  "reaction dmg bonus": "reactionBonus",
  "elemental reaction dmg": "reactionBonus",
  "transformative dmg": "reactionBonus",
  "swirl dmg": "reactionBonus",
  "bloom dmg": "reactionBonus",
  "hyperbloom dmg": "reactionBonus",
  "burgeon dmg": "reactionBonus",
  "overloaded dmg": "reactionBonus",
  "shatter dmg": "reactionBonus",
  "superconduct dmg": "reactionBonus",
  "electro-charged dmg": "reactionBonus",
  "electrocharged dmg": "reactionBonus",
  "aggravate dmg": "reactionBonus",
  "spread dmg": "reactionBonus",
};

/**
 * Patterns for detecting target scope
 */
const TARGET_PATTERNS: { pattern: RegExp; target: EffectTargetType }[] = [
  { pattern: /\b(all party members|party|nearby party|nearby characters|all allies)\b/i, target: "party" },
  { pattern: /\b(nearby party members|party members)\b/i, target: "party" },
  { pattern: /\b(self|wielder|equipping character|character equipped)\b/i, target: "self" },
  { pattern: /\b(active character|active member|active party member|new character|taking the field|character taking the field)\b/i, target: "main_dps" },
  { pattern: /\b(opponent\w*|enemy\w*|target\w*)\b/i, target: "enemy" },
];

/**
 * Detect target from description text. Returns whether an explicit target
 * keyword was found (otherwise the caller may inherit context).
 */
function detectTargetEx(text: string): { target: EffectTargetType; found: boolean } {
  for (const { pattern, target } of TARGET_PATTERNS) {
    if (pattern.test(text)) return { target, found: true };
  }
  return { target: "self", found: false };
}

/**
 * Detect target from description text
 */
function detectTarget(text: string): EffectTargetType {
  return detectTargetEx(text).target;
}

/**
 * Detect operation type from text
 */
function detectOperation(
  text: string,
  beforeStat: boolean,
  isPercent: boolean
): EffectOperationType {
  const lower = text.toLowerCase();
  /* verbs immediately governing the value — "CRIT Rate is increased by 12%"
     while an earlier HP trigger says "increases or decreases": the reducing
     verb must be in the same clause as the mention + its value. */
  const hasReducing = /\b(reduc\w*|decreas\w*|lower\w*)\b/.test(lower);
  const hasIncreasing = /\b(increas\w*|rais\w*|boost\w*|grant\w*|add\w*|bonus\w*)\b/.test(lower);
  const byValue = /\bby\b/.test(lower) || /-/.test(lower) || /\+/.test(lower);

  if (hasReducing && byValue && !hasIncreasing) {
    return isPercent ? "reduce_percent" : "reduce_flat";
  }
  if (hasIncreasing) {
    return isPercent ? "add_percent" : "add_flat";
  }
  if (hasReducing) {
    return isPercent ? "reduce_percent" : "reduce_flat";
  }
  if (/^-/.test(text.trim())) {
    return isPercent ? "reduce_percent" : "reduce_flat";
  }
  return isPercent ? "add_percent" : "add_flat";
}

/**
 * Extract numeric value from text, handling ranges and percentages
 */
function extractValue(text: string): { value: number; isPercent: boolean } {
  const percentMatch = /([\d.]+)\s*%/.exec(text);
  if (percentMatch) {
    return { value: parseFloat(percentMatch[1]), isPercent: true };
  }

  const rangeMatch = /([\d.]+)\s*[–-]\s*([\d.]+)/.exec(text);
  if (rangeMatch) {
    const max = Math.max(parseFloat(rangeMatch[1]), parseFloat(rangeMatch[2]));
    return { value: max, isPercent: false };
  }

  const numberMatch = /([\d.]+)/.exec(text);
  if (numberMatch) {
    return { value: parseFloat(numberMatch[1]), isPercent: false };
  }

  return { value: 0, isPercent: false };
}

/**
 * Determine the canonical stat key from a matched stat name
 */
function resolveStatKey(statName: string, isPercent: boolean): EffectStatKey {
  const lower = statName.toLowerCase().trim();

  /* bare stat names must honor the percent flag BEFORE the alias table,
     otherwise "ATK by 20%" resolves to atkFlat instead of atkPct. */
  if (lower === "atk" || lower === "attack" || lower === "base atk") {
    return isPercent ? "atkPct" : "atkFlat";
  }
  if (lower === "hp" || lower === "max hp") {
    return isPercent ? "hpPct" : "hpFlat";
  }
  if (lower === "def" || lower === "defense") {
    return isPercent ? "defPct" : "defFlat";
  }

  const direct = STAT_ALIASES[lower];
  if (direct) return direct;

  for (const [alias, key] of Object.entries(STAT_ALIASES)) {
    if (lower.includes(alias) || alias.includes(lower)) {
      return key;
    }
  }

  return "atkFlat";
}

/**
 * Sniff the stat key from free text when structured parsing yields nothing.
 * Returns the canonical stat key (element DMG bonuses preferred over generic).
 */
function sniffStatKey(description: string, isPercent: boolean): EffectStatKey {
  const lower = description.toLowerCase();
  if (/crit\s*(?:rate|cr)/.test(lower)) return "critRate";
  if (/crit\s*(?:dmg|damage|cd)/.test(lower)) return "critDmg";
  if (/elemental mastery|em\b/.test(lower)) return "em";
  if (/energy recharge|er\b/.test(lower)) return "er";
  if (/reaction|swirl|bloom|hyperbloom|burgeon|overload|shatter|superconduct|electro.?charged|aggravate|spread/.test(lower))
    return "reactionBonus";
  if (/physical|phys/.test(lower)) return "dmgBonusPhys";
  if (/pyro/.test(lower)) return "dmgBonusPyro";
  if (/hydro/.test(lower)) return "dmgBonusHydro";
  if (/cryo/.test(lower)) return "dmgBonusCryo";
  if (/electro/.test(lower)) return "dmgBonusElectro";
  if (/anemo/.test(lower)) return "dmgBonusAnemo";
  if (/geo/.test(lower)) return "dmgBonusGeo";
  if (/dendro/.test(lower)) return "dmgBonusDendro";
  if (/res\s*(?:shred|reduction)/.test(lower)) return isPercent ? "resShred" : "resShred";
  if (/def\s*(?:shred|reduction)/.test(lower)) return "defShred";
  if (/atk|attack/.test(lower)) return isPercent ? "atkPct" : "atkFlat";
  if (/hp/.test(lower)) return isPercent ? "hpPct" : "hpFlat";
  if (/def/.test(lower)) return isPercent ? "defPct" : "defFlat";
  return "dmgBonus";
}

/**
 * Extract refinement values from R1-R5 descriptions
 */
export function extractRefinementValues(
  refinements: Record<string, { description: string; values: string[] }>
): Record<number, number> {
  const result: Record<number, number> = {};

  for (let r = 1; r <= 5; r++) {
    const key = `r${r}`;
    const data = refinements[key];
    if (data?.values?.[0]) {
      const val = parseFloat(data.values[0].replace("%", ""));
      if (!isNaN(val)) {
        result[r] = val;
      }
    }
  }

  return result;
}

/**
 * Substitute genshin-db placeholder tokens ({0}, {1} ...) with the actual
 * values from the refinement's `values` array. Without this, descriptions that
 * still contain <color=...>{0}</color> markers lose every number and parse to
 * nothing (or hit the fallback path with a hardcoded stat).
 */
export function substitutePlaceholders(
  description: string,
  values: string[] = []
): string {
  if (!description.includes("{")) return description;
  return description.replace(/\{(\d+)\}/g, (_m, i: string) => {
    const idx = parseInt(i, 10);
    return values[idx] ?? `{${i}}`;
  });
}

/* ---------------- Universal state / stack / condition extraction ---------------- */

/** Seconds a duration lasts ("for 10s", "lasts 12s", "for 6 seconds"). */
export function extractDurationSeconds(text: string): number | undefined {
  const m =
    /\b(?:for|lasts?|lasting)\s+([\d.]+)\s*(?:s\b|sec\b|seconds?)\b/i.exec(text) ??
    /\b([\d.]+)\s*(?:s\b|sec\b|seconds?)\s+duration\b/i.exec(text);
  return m ? parseFloat(m[1]) : undefined;
}

/** Recast window ("once every 0.3s", "can be triggered once every 15s",
 *  "cooldown of 20s", "will trigger every 10s"). */
export function extractCooldown(
  text: string
): { seconds: number; sourceText?: string } | undefined {
  const m =
    /\bcooldown\s+of\s+([\d.]+)\s*s\b/i.exec(text) ??
    /\b(?:can\s+)?(?:only\s+)?(?:occur|trigger\w*|trigger)\s+(?:only\s+)?(?:once\s+)?every\s+([\d.]+)\s*s\b/i.exec(text) ??
    /\btrigger\s+every\s+([\d.]+)\s*s\b/i.exec(text);
  return m ? { seconds: parseFloat(m[1]), sourceText: m[0] } : undefined;
}

/** Short human-readable trigger for an effect ("Elemental Skill", "On hit"). */
export function extractTriggerLabel(text: string): string | undefined {
  const lower = text.toLowerCase();
  const map: { re: RegExp; label: string }[] = [
    { re: /\belemental\s+burst\b/, label: "Elemental Burst" },
    { re: /\belemental\s+skill\b/, label: "Elemental Skill" },
    { re: /\bnormal\s+attack\b/, label: "Normal Attack" },
    { re: /\bcharged\s+attack\b/, label: "Charged Attack" },
    { re: /\bplung\w*\s+attack\b/, label: "Plunging Attack" },
    { re: /\bnightsoul\s+burst\b/, label: "Nightsoul Burst" },
    { re: /\belemental\s+reaction\b/, label: "Elemental Reaction" },
    { re: /\bon\s+hit\b/, label: "On hit" },
  ];
  for (const { re, label } of map) {
    if (re.test(lower)) return label;
  }
  return undefined;
}

/** Stack metadata derived generically from description text — max stacks,
 *  per-stack values, thresholds, trigger, duration, refresh/persistence.
 *  Returns null when the text has no stack language at all. "Stacks" plus the
 *  sibling tokens the game uses for the same mechanic (Seals, Sigils, Charges)
 *  are all normalized to the same universal model. */
export function extractStackMeta(text: string): EffectStackMeta | null {
  const token = "(?:stacks?|seals?|sigils?|charges?|times?)";
  const maxStackMatch =
    new RegExp(`\\b(?:max(?:imum)?|up\\s+to|at\\s+most|a\\s+maximum\\s+of)\\s+(\\d+)\\s+${token}\\b`, "i").exec(text) ??
    new RegExp(`\\bstack(?:ing)?\\s+(?:up\\s+to)?\\s*(\\d+)\\s*${token}\\b`, "i").exec(text) ??
    new RegExp(`\\b${token}\\s+(?:up\\s+to|a\\s+maximum\\s+of)\\s+(\\d+)\\b`, "i").exec(text) ??
    new RegExp(`\\bhave\\s+(\\d+)\\s+max(?:imum)?\\s+${token}\\b`, "i").exec(text) ??
    new RegExp(`\\b(\\d+)\\s+${token}\\b`, "i").exec(text);
  if (!maxStackMatch) return null;
  const maximumStacks = parseInt(maxStackMatch[1], 10);
  const sourceText = maxStackMatch[0];

  /* "each providing X% STAT" / "gaining X% DEF for each stack" / "X% per stack" */
  const perStackMatch =
    /\b(?:each\s+(?:provid\w*|stack\s+(?:increas\w*|provid\w*))|per\s+(?:each\s+)?stack|for\s+(?:each\s+)?stack)\b.{0,40}?([\d.]+)\s*%/i.exec(text) ??
    /\b([\d.]+)\s*%\s+(?:for|per)\s+(?:each\s+)?stack\b/i.exec(text);
  /* "increased by X% per stack" / "by X% for each stack" (percent of base) */
  const perStackPercentMatch =
    /\bincreas\w*\s+by\s+([\d.]+)%\s+(?:for|per)\s+(?:each\s+)?stack\b/i.exec(text);
  /* "Once N stacks are reached, the ... increased by X%" */
  const thresholdMatch =
    /\b(?:once|at|when)\s+(\d+)\s+(?:stacks?|seals?|sigils?|charges?)\b.{0,80}?increas\w*\s+by\s+([\d.]+)%/i.exec(text);

  return {
    hasStacks: true,
    maximumStacks,
    perStack: perStackMatch ? parseFloat(perStackMatch[1]) : undefined,
    perStackPercent: perStackPercentMatch ? parseFloat(perStackPercentMatch[1]) : undefined,
    thresholdPercent: thresholdMatch
      ? { at: parseInt(thresholdMatch[1], 10), percent: parseFloat(thresholdMatch[2]) }
      : undefined,
    trigger: extractTriggerLabel(text),
    duration: extractDurationSeconds(text),
    refresh: /\b(refreshes?\s+(?:the\s+)?duration|refreshes?\s+(?:the\s+)?stack)/i.test(text),
    persistsOnSwap:
      /\b(persist\w*\s+(?:after\s+)?(?:swapping|switching|leaving\s+the\s+field)|will\s+not\s+be\s+(?:reset|dispelled|lost))/i.test(text),
    persistsOffField:
      /\b(?:continue\w*\s+to\s+stack|still\s+trigger\w*)\b.{0,40}\boff-?field\b/i.test(text) ||
      /\bstacks\b.{0,30}\bpersist\b/i.test(text),
    sourceText,
  };
}

/** Named state / field / HP-gate a condition the effect needs active.
 *  `state` conditions carry a `multiplier` when the text boosts the effect
 *  while the state is up ("Scorching Brilliance effects are increased by
 *  75%"). No effect/weapon name is special-cased. */
export function extractConditionInfo(
  text: string
): EffectConditionInfo | undefined {
  const lower = text.toLowerCase();

  const state =
    /\b(?:when|while|in)\s+(?:the\s+)?(?:equipping\s+character|character|wielder|user)\s+is\s+in\s+the\s+([A-Za-z'’\s]+?)\s+state\b/i.exec(
      text
    ) ??
    /\bin\s+the\s+([A-Za-z'’\s]+?)\s+state\b/i.exec(text) ??
    /\bunder\s+the\s+([A-Za-z'’\s]+?)\s+state\b/i.exec(text);
  if (state) {
    const label = state[1].trim().replace(/\s+/g, " ");
    const mult = extractStateMultiplier(text);
    const multiplier = mult && mult.state === label ? mult.multiplier : undefined;
    return {
      type: "state",
      value: label,
      label,
      multiplier,
      sourceText: state[0],
    };
  }

  if (/\b(?:while|when)\s+protected\s+by\s+(?:a\s+)?shield\b/i.test(lower)) {
    return { type: "shielded", label: "Shielded", sourceText: "protected by a shield" };
  }
  if (
    /\b(?:while|when)\s+(?:the\s+)?(?:equipping\s+character|character|wielder|user)\s+is\s+(?:not\s+on\s+(?:the\s+)?field|off-?field)\b/i.test(
      lower
    ) ||
    /\bworks?\s+off-?field\b/i.test(lower) ||
    /\bstill\s+(?:to\s+)?trigger\w*\s+even\s+if\s+the\s+character\s+is\s+not\s+on\s+the\s+field\b/i.test(lower)
  ) {
    return { type: "off_field", label: "Off-field", sourceText: "off-field" };
  }
  if (
    /\b(?:while|when)\s+(?:the\s+)?(?:equipping\s+character|character|wielder|user)\s+is\s+on\s+the\s+field\b/i.test(
      lower
    )
  ) {
    return { type: "on_field", label: "On-field", sourceText: "on the field" };
  }

  const hpBelow =
    /\bwhen\s+(?:the\s+)?(?:wielder'?s|equipping\s+character'?s|character'?s|their)\s+hp\s+is\s+(?:less\s+than|below|under|lower\s+than)\s+([\d.]+)%/i.exec(
      lower
    );
  if (hpBelow) {
    return {
      type: "hp_below",
      value: parseFloat(hpBelow[1]),
      label: `HP < ${hpBelow[1]}%`,
      sourceText: hpBelow[0],
    };
  }
  const hpAbove =
    /\bwhen\s+(?:the\s+)?(?:wielder'?s|equipping\s+character'?s|character'?s|their)\s+hp\s+is\s+(?:greater\s+than|above|higher\s+than)\s+([\d.]+)%/i.exec(
      lower
    );
  if (hpAbove) {
    return {
      type: "hp_above",
      value: parseFloat(hpAbove[1]),
      label: `HP > ${hpAbove[1]}%`,
      sourceText: hpAbove[0],
    };
  }

  const enemyHp =
    /\b(?:opponents?|enemies?|targets?)\s+(?:with\s+)?(?:less\s+than|below|under|lower\s+than)\s+([\d.]+)%\s*hp\b/i.exec(
      lower
    );
  if (enemyHp) {
    return {
      type: "enemy_hp_below",
      value: parseFloat(enemyHp[1]),
      label: `Enemy HP < ${enemyHp[1]}%`,
      sourceText: enemyHp[0],
    };
  }

  return undefined;
}

/** "While in the X state / When in X, ... effects are increased by Y%" → { state, multiplier }. */
export function extractStateMultiplier(
  text: string
): { state: string; multiplier: number } | undefined {
  const m =
    /\b(?:while|when)\s+(?:the\s+)?(?:equipping\s+character|character|wielder|user)?\s*(?:is\s+in\s+(?:the\s+)?|in\s+(?:the\s+)?|under\s+(?:the\s+)?)([A-Za-z'’\s]+?)(?:'s\s+Blessing|\s+state|\s+mode|,).{0,140}?effects?\s+are\s+increased\s+by\s+([\d.]+)%/i.exec(
      text
    ) ??
    /\b(?:while|when)\s+(?:the\s+)?(?:equipping\s+character|character|wielder|user)\s+is\s+in\s+the\s+([A-Za-z'’\s]+?)\s+state.{0,140}?effects?\s+are\s+increased\s+by\s+([\d.]+)%/i.exec(
      text
    );
  if (!m) return undefined;
  let state = m[1].trim().replace(/\s+/g, " ");
  if (/nightsoul/i.test(state) && !/blessing/i.test(state)) {
    state = "Nightsoul's Blessing";
  }
  return { state, multiplier: 1 + parseFloat(m[2]) / 100 };
}

/** A set bonus that amplifies the 2-Piece Set Bonus. Generic detection of the
 *  mechanic shared by Crimson Witch ("increases the 2-Piece Set Bonus by 50%
 *  ... Max 3 stacks") and Pale Flame ("Once 2 stacks are reached, the 2-set
 *  effect is increased by 100%") — no set name is hardcoded. */
export interface SetAmplifier {
  perStackPercent?: number;
  threshold?: { at: number; percent: number };
  maxStacks: number;
  trigger?: string;
  duration?: number;
}

export function extractSetAmplifier(text: string): SetAmplifier | null {
  /* Locate the 2-Piece Set Bonus / 2-set effect clause anywhere in the text,
     then look for "increases ... by X%" within a window around it — the verb
     may come BEFORE the clause (Crimson Witch: "...increases the 2-Piece Set
     Bonus by 50%") or AFTER it (Pale Flame: "...the 2-set effect is increased
     by 100%"). */
  const setIdx = text.search(
    /\b(?:2-?[Pp]iece\s*[Ss]et\s*[Bb]onus|2-?[Ss]et\s+[Ee]ffect|two-?piece\s+[Ss]et\s+[Bb]onus)\b/i
  );
  if (setIdx < 0) return null;
  /* the amplifying verb may sit BEFORE the clause name (Crimson Witch:
     "...increases the 2-Piece Set Bonus by 50%") or AFTER it (Pale Flame:
     "...the 2-set effect is increased by 100%"). Search only the sentence
     that CONTAINS the clause so another buff's number can never be picked. */
  const clauseSentence = text
    .split(/(?:\.|;)\s+/)
    .find(
      (s) =>
        /\b(?:2-?[Pp]iece\s*[Ss]et\s*[Bb]onus|2-?[Ss]et\s+[Ee]ffect|two-?piece\s+[Ss]et\s+[Bb]onus)\b/i.test(
          s
        )
    );
  if (!clauseSentence) return null;
  const incr =
    /\bincreas\w*\b.{0,120}?\bby\s+([\d.]+)%/i.exec(clauseSentence) ??
    /\bby\s+([\d.]+)%[^.]{0,60}\bincreas\w*\b/i.exec(clauseSentence);
  if (!incr) return null;
  const percent = parseFloat(incr[1]);
  const maxStacksMatch =
    /\b(?:max(?:imum)?|up\s+to|at\s+most|a\s+maximum\s+of)\s+(\d+)\s+(?:stacks?|seals?|sigils?|charges?)\b/i.exec(text);
  const onceMatch =
    /\b(?:once|at|when)\s+(\d+)\s+(?:stacks?|seals?|sigils?|charges?)\s+are\s+reached\b/i.exec(text) ??
    /\b(?:at|once)\s+(\d+)\s+stacks?\b/i.exec(text);
  const maxStacks = maxStacksMatch
    ? parseInt(maxStacksMatch[1], 10)
    : onceMatch
      ? parseInt(onceMatch[1], 10)
      : 1;
  const trigger = extractTriggerLabel(text);
  /* duration belongs to the amplifier clause itself (Crimson Witch "...by 50%
     of its starting value for 10s"), NOT any other sentence's buff — Pale
     Flame's ATK stacks say "for 7s" but the 2-set amplifier is indefinite. */
  const duration = extractDurationSeconds(clauseSentence);

  if (onceMatch) {
    return {
      threshold: { at: parseInt(onceMatch[1], 10), percent },
      maxStacks,
      trigger,
      duration,
    };
  }
  return { perStackPercent: percent, maxStacks, trigger, duration };
}

/**
 * Parse a single effect description into structured effects
 */
export function parseEffectDescription(description: string): ParsedEffect[] {
  const effects: ParsedEffect[] = [];
  const cleanDesc = description
    .replace(/<color=#[0-9a-fA-F]{6,8}>/g, "")
    .replace(/<\/color>/g, "")
    .replace(/\{[^}]+\}/g, "X");

  /* split on sentence-ending periods/semicolons that are FOLLOWED by
     whitespace only — a decimal point ("0.8%") is not a sentence break. */
  const sentences = cleanDesc
    .split(/(?:\.|;)\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  /* carry the target of a previous sentence forward — e.g. Elegy's "all
     nearby party members will obtain the Millennial Movement: Farewell Song
     effect" then "Farewell Song increases Elemental Mastery by 100" should
     inherit the "party" target. */
  let inheritedTarget: EffectTargetType | undefined;

  for (const sentence of sentences) {
    const { target, found } = detectTargetEx(sentence);
    const effectiveTarget = found ? target : (inheritedTarget ?? "self");
    if (found && target === "party") inheritedTarget = "party";
    const statMatches = findStatMentions(sentence);

    /* enemy-HP threshold ("opponents with less than 30% HP") is a CONDITION,
       not a HP buff — collect it once per sentence and skip the HP mention. */
    const enemyHpMatch = /(less|greater|more|below|above|under)\s+than\s+([\d.]+)\s*%/.exec(
      sentence
    );
    const enemyHpCondition = enemyHpMatch
      ? `enemy HP ${enemyHpMatch[1] === "less" || enemyHpMatch[1] === "below" || enemyHpMatch[1] === "under" ? "<" : ">"} ${enemyHpMatch[2]}%`
      : undefined;

    /* per-sentence universal state metadata — every effect in this sentence
       inherits the same trigger / stack / condition / duration model. */
    const sentenceStacks = extractStackMeta(sentence);
    const sentenceCondition = extractConditionInfo(sentence);
    const sentenceCooldown = extractCooldown(sentence);
    const sentenceDuration = extractDurationSeconds(sentence);
    const sentenceTrigger = extractTriggerLabel(sentence);
    const sentenceConditionInfo: EffectConditionInfo | undefined =
      sentenceCondition ??
      (enemyHpCondition && enemyHpMatch
        ? {
            type: "enemy_hp_below",
            value: parseFloat(enemyHpMatch[2]),
            label: enemyHpCondition,
            sourceText: enemyHpMatch[0],
          }
        : undefined);

    for (const match of statMatches) {
      const statKey = match.statName.toLowerCase().trim();
      if (enemyHpCondition && (statKey === "hp" || statKey === "max hp")) continue;

      /* healing/damage procs phrased as "X% of ATK" ("regenerating HP equal
         to 100% of ATK", "dealing 200% of ATK as DMG", "dealing 125% Physical
         ATK DMG") are not stat buffs — the numbers there are heal/damage
         multipliers, not ATK% gains. */
      if (statKey === "atk" || statKey === "attack" || statKey === "base atk") {
        if (/(equal\s+to\s+\d+%?\s+of\s+(your\s+)?(atk|attack))/i.test(sentence)) continue;
        if (/dealing\s+[\d.]+\s*%?/.test(sentence) && /\b(atk|attack)\b.*\b(dmg|damage)\b/i.test(sentence)) continue;
        if (/\b(atk|attack)\b.*\bas\s+(dmg|damage)\b/i.test(sentence)) continue;
      }
      if (statKey === "hp" || statKey === "max hp") {
        if (/(equal\s+to\s+\d+%?\s+of\s+(your\s+)?(atk|max\s+hp|hp))/i.test(sentence)) continue;
        if (/(regenerat|heal|restore|recover).{0,30}\bhp\b/i.test(sentence)) continue;
        /* "When current HP increases or decreases" (Marechaussee Hunter) is a
           condition trigger, not an HP buff — skip the HP mention. */
        if (/\b(when|if|after|while|once)\b.{0,60}\bhp\b.{0,40}\b(increases?|decreases?|changes?|fluctuates?|rises?|falls?|lowers?|is\s+(?:increased|decreased))\b/i.test(match.context)) continue;
      }

      /* "dealing 200% of ATK as DMG" / "DMG equal to X% of ATK" is a damage
         proc, not a DMG% bonus — skip those mentions. */
      if (/^dmg$/i.test(statKey) || /^damage$/i.test(statKey)) {
        if (/\b(as dmg|as damage|dealing)\b/i.test(match.context)) continue;
        if (/\b(dmg|damage)\s+equal\s+to\b/i.test(sentence)) continue;
      }

      const nearest = nearestValue(sentence, match.index, match.length);
      if (!nearest) continue;
      const { value, isPercent } = nearest;

      /* probability values ("a 60% chance to ...") are not stat buffs. */
      if (/\bchance\b/i.test(match.context)) continue;

      /* cap values ("a maximum bonus of 80% ATK", "A maximum of 75% bonus
         DMG") and base references ("over the base 100%") are limits/anchors,
         not buff amounts. */
      if (/\b(maximum|max)\s+bonus\s+of\b/i.test(match.context)) continue;
      if (/\b(maximum|max)\s+of\s+[\d.]+\s*%/i.test(match.context)) continue;
      if (/\bover\s+the\s+base\b/i.test(match.context) && /\b(energy\s+recharge|er)\b/i.test(match.context)) continue;

      /* numbers that scale off another stat ("ATK Bonus based on 0.8% of the
         wielder's Max HP", "1.2% of Max HP", "increased by 1% of Max HP",
         "25% of Energy Recharge") are dynamic — not flat buffs. */
      if (/\b(based on|equal to)\s+[\d.]+\s*%?\s+of\b/i.test(sentence)) continue;
      if (/\b([\d.]+%?\s+of\s+the\s+(wielder'?s|equipping\s+character'?s|character'?s|max))\b/i.test(sentence)) continue;
      if (/\b[\d.]+\s*%?\s+of\s+(max\s+)?(hp|atk|def|elemental\s+mastery|energy\s+recharge|er)\b/i.test(sentence)) continue;
      if (value === 0) continue;

      const stat = resolveStatKey(match.statName, isPercent);
      const operation = detectOperation(match.context, match.beforeStat, isPercent);

      /* "attacks an opponent affected by Cryo" — the opponent is a CONDITION,
         not the buff's target. Only debuff stats (RES/DEF shred) target the
         enemy; buff stats on the holder stay self. */
      const target =
        effectiveTarget === "enemy" &&
        stat !== "resShred" &&
        stat !== "resShredPhys" &&
        stat !== "defShred"
          ? "self"
          : effectiveTarget;

      /* the same stat mentioned twice in one sentence ("Plunging Attack DMG
         +16% and Attack DMG +16%") must not produce duplicate effects. */
      if (effects.some((e) => e.stat === stat && e.value === value && e.operation === operation)) {
        continue;
      }

      effects.push({
        stat,
        operation,
        value,
        valueType: isPercent ? "percent" : "flat",
        target,
        condition: enemyHpCondition,
        description: sentence.trim(),
        stacks: sentenceStacks ?? undefined,
        conditionInfo: sentenceConditionInfo,
        cooldown: sentenceCooldown,
        durationInfo: sentenceDuration !== undefined ? { seconds: sentenceDuration } : undefined,
        trigger: sentenceTrigger,
        parseStatus: "parsed",
      });
    }
  }

  return effects;
}

/**
 * Find all stat mentions in a sentence with surrounding context
 */
function findStatMentions(sentence: string): { statName: string; context: string; beforeStat: boolean; index: number; length: number }[] {
  const results: { statName: string; context: string; beforeStat: boolean; index: number; length: number }[] = [];

  const statNames = Object.keys(STAT_ALIASES).sort((a, b) => b.length - a.length);
  const statPattern = new RegExp(`\\b(${statNames.map(escapeRegex).join("|")})\\b`, "gi");

  let match;
  while ((match = statPattern.exec(sentence)) !== null) {
    const statName = match[1];
    const start = Math.max(0, match.index - 40);
    const end = Math.min(sentence.length, match.index + match[0].length + 40);
    const context = sentence.slice(start, end);
    const beforeStat = /\b(increase|raise|boost|grant|add|decrease|reduce|lower)\b/i.test(
      sentence.slice(Math.max(0, match.index - 30), match.index)
    );

    results.push({
      statName: statName.toLowerCase(),
      context,
      beforeStat,
      index: match.index,
      length: match[0].length,
    });
  }

  return results;
}

/** A number followed by "s"/"sec" is a duration/cooldown — never a stat value. */
function isDurationToken(sentence: string, t: RegExpMatchArray): boolean {
  const after = sentence.slice((t.index ?? 0) + t[0].length);
  return /^\s*(s\b|sec\b|second|seconds)/i.test(after);
}

/** Find the numeric value for a stat mention.
 *  Prefers the value that FOLLOWS the mention — "CRIT DMG increased by 20% and
 *  ATK increased by 28%" must give ATK its own 28%, not the preceding 20% that
 *  belongs to the previous stat. Only falls back to the closest number when no
 *  valid value follows. Returns null for duration/cooldown numbers. */
function nearestValue(
  sentence: string,
  index: number,
  mentionLength = 0
): { value: number; isPercent: boolean } | null {
  /* match real numbers only — "20", "0.8", "28" — a bare "." token would
     parseFloat to NaN. */
  const tokens = Array.from(sentence.matchAll(/\d+(?:\.\d+)?/g));
  if (tokens.length === 0) return null;

  const mentionEnd = index + mentionLength;

  /* first valid value strictly after the stat mention */
  for (const t of tokens) {
    if ((t.index ?? 0) >= mentionEnd) {
      if (isDurationToken(sentence, t)) continue;
      const after = sentence.slice((t.index ?? 0) + t[0].length);
      return { value: parseFloat(t[0]), isPercent: /^\s*%/.test(after) };
    }
  }

  /* no value follows — "gain 20% ATK" → fall back to the closest number */
  let best: RegExpMatchArray | null = null;
  let bestDist = Infinity;
  for (const t of tokens) {
    const dist = Math.abs((t.index ?? 0) - index);
    if (dist < bestDist) {
      bestDist = dist;
      best = t;
    }
  }
  if (!best) return null;
  if (isDurationToken(sentence, best)) return null;

  const after = sentence.slice((best.index ?? 0) + best[0].length);
  return { value: parseFloat(best[0]), isPercent: /^\s*%/.test(after) };
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** All numbers inside a genshin-db value string ("8/16/28%" → [8,16,28],
 *  "20%" → [20]). Used to realign refinement values that the description
 *  parser may skip (caps, chances, durations). */
function valueNumbers(v: string): number[] {
  return (v.match(/[\d.]+/g) ?? []).map((n) => parseFloat(n)).filter((n) => !isNaN(n));
}

/**
 * Parse weapon passive from genshin-db API data
 */
export function parseWeaponPassive(
  weaponId: string,
  weaponName: string,
  effectName: string,
  refinements: Record<string, { description: string; values: string[] }>
): Effect[] {
  const effects: Effect[] = [];
  const r1 = refinements.r1;
  if (!r1) return effects;

  const r1Description = substitutePlaceholders(r1.description, r1.values ?? []);
  const parsed = parseEffectDescription(r1Description);
  const refinementScaling = extractRefinementValues(refinements);

  /* The genshin-db `values` array can contain entries the description parser
     skips (caps, chances, durations), so index i of `values` does NOT line up
     with parsed effect i. Instead, realign every parsed effect to the base
     value nearest to it, then reuse that index for the other refinements. */
  const baseValueLists = (refinements.r1?.values ?? []).map(valueNumbers);

  for (let i = 0; i < parsed.length; i++) {
    const p = parsed[i];
    const refValues: Record<number, number> = {};

    let bestIdx = -1;
    let bestDist = Infinity;
    for (let k = 0; k < baseValueLists.length; k++) {
      for (const num of baseValueLists[k]) {
        const dist = Math.abs(num - p.value);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = k;
        }
      }
    }

    for (let r = 1; r <= 5; r++) {
      const rData = refinements[`r${r}`];
      if (bestIdx >= 0 && rData?.values?.[bestIdx]) {
        const nums = valueNumbers(rData.values[bestIdx]);
        const val = nums[0] ?? p.value;
        if (!isNaN(val)) refValues[r] = val;
      } else if (r === 1) {
        refValues[r] = p.value;
      }
    }

    if (Object.keys(refValues).length === 0) {
      refValues[1] = p.value;
    }

    const stateMult = extractStateMultiplier(r1Description);
    const passiveCond = extractConditionInfo(r1Description);
    const inheritedCond =
      p.conditionInfo ??
      (stateMult
        ? { type: "state" as const, label: stateMult.state, multiplier: stateMult.multiplier }
        : passiveCond);

    effects.push({
      id: `weapon-${weaponId}-passive-${i}`,
      sourceId: weaponId,
      sourceType: "weapon_passive",
      sourceName: weaponName,
      targetType: p.target,
      stat: p.stat,
      operation: p.operation,
      value: refValues[1] ?? p.value,
      valueType: p.valueType,
      condition: p.condition ? { type: "always", description: p.condition } : undefined,
      scaling: {
        refinement: refValues,
      },
      stacks: p.stacks,
      conditionInfo: inheritedCond,
      cooldown: p.cooldown,
      durationInfo: p.durationInfo,
      trigger: p.trigger,
      parseStatus: p.parseStatus,
      enabled: true,
      description: `${effectName}: ${p.description}`,
      refinement: 1,
    });
  }

  if (effects.length === 0 && parsed.length === 0) {
    const target = detectTarget(r1Description);
    const { value, isPercent } = extractValue(r1Description);

    if (value > 0) {
      const stat = sniffStatKey(r1Description, isPercent);
      effects.push({
        id: `weapon-${weaponId}-passive-0`,
        sourceId: weaponId,
        sourceType: "weapon_passive",
        sourceName: weaponName,
        targetType: target,
        stat,
        operation: "add_percent",
        value,
        valueType: isPercent ? "percent" : "flat",
        scaling: {
          refinement: refinementScaling,
        },
        enabled: true,
        description: `${effectName}: ${r1Description}`,
        refinement: 1,
      });
    }
  }

  return effects;
}

/**
 * Parse artifact set effect description
 */
export function parseArtifactEffect(
  setId: string,
  setName: string,
  pieceCount: 2 | 4,
  description: string
): Effect[] {
  const parsed = parseEffectDescription(description);
  const effects: Effect[] = [];

  for (let i = 0; i < parsed.length; i++) {
    const p = parsed[i];
    effects.push({
      id: `artifact-${setId}-${pieceCount}pc-${i}`,
      sourceId: setId,
      sourceType: pieceCount === 2 ? "artifact_2pc" : "artifact_4pc",
      sourceName: setName,
      targetType: p.target,
      stat: p.stat,
      operation: p.operation,
      value: p.value,
      valueType: p.valueType,
      condition: p.condition ? { type: "always", description: p.condition } : undefined,
      stacks: p.stacks,
      conditionInfo: p.conditionInfo,
      cooldown: p.cooldown,
      durationInfo: p.durationInfo,
      trigger: p.trigger,
      parseStatus: p.parseStatus,
      enabled: true,
      description: `${pieceCount}-piece: ${p.description}`,
    });
  }

  if (effects.length === 0) {
    /* a 2-Piece-Set-Bonus amplifier clause ("increases the 2-Piece Set Bonus
       by 50% ... Max 3 stacks") is not a stat buff — it scales the 2pc value
       and is captured by extractSetAmplifier instead. */
    if (extractSetAmplifier(description)) return effects;

    const target = detectTarget(description);
    const { value, isPercent } = extractValue(description);

    /* procs that are not stat buffs — energy regeneration, healing,
       damage multipliers, "after X" triggers with no stated stat. Also skip
       dynamic-scaling phrases ("X% of Energy Recharge", "X% of Max HP")
       that have no static value. */
    if (
      /(regenerat|restore|recover|heal|deal\w*|dealing|inflict)/i.test(description) &&
      !/(increase|boost|gain|grant)\w*\s+[\d.]+\s*%?\s+(atk|attack|hp|def|crit|dmg|damage|em|elemental mastery|er|energy recharge)/i.test(description)
    ) {
      return effects;
    }
    if (
      /\b[\d.]+\s*%?\s+of\s+(energy\s+recharge|er|max\s+(hp|atk|def)|elemental\s+mastery|hp|atk|def)\b/i.test(description)
    ) {
      return effects;
    }

    if (value > 0) {
      const stat = sniffStatKey(description, isPercent);
      effects.push({
        id: `artifact-${setId}-${pieceCount}pc-0`,
        sourceId: setId,
        sourceType: pieceCount === 2 ? "artifact_2pc" : "artifact_4pc",
        sourceName: setName,
        targetType: target,
        stat,
        operation: "add_percent",
        value,
        valueType: isPercent ? "percent" : "flat",
        stacks: extractStackMeta(description) ?? undefined,
        conditionInfo: extractConditionInfo(description),
        cooldown: extractCooldown(description),
        durationInfo:
          extractDurationSeconds(description) !== undefined
            ? { seconds: extractDurationSeconds(description) as number }
            : undefined,
        trigger: extractTriggerLabel(description),
        parseStatus: "partially_parsed",
        enabled: true,
        description: `${pieceCount}-piece: ${description}`,
      });
    }
  }

  return effects;
}

/**
 * Convert parsed effects to AggregatedBuffs for compatibility
 */
export function parsedEffectsToBuffs(effects: ParsedEffect[]): Partial<AggregatedBuffs> {
  const result: Partial<AggregatedBuffs> = {};

  for (const e of effects) {
    const key = e.stat as keyof AggregatedBuffs;
    if (key in { atkFlat: 0, atkPct: 0, defFlat: 0, defPct: 0, hpFlat: 0, hpPct: 0, em: 0, er: 0, critRate: 0, critDmg: 0, dmgBonus: 0, dmgBonusPhys: 0, dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0, dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0, resShred: 0, resShredPhys: 0, defShred: 0, reactionBonus: 0 }) {
      const current = (result[key] as number) ?? 0;
      if (e.operation === "add_percent" || e.operation === "add_flat") {
        (result as Record<string, number>)[key] = current + e.value;
      } else if (e.operation === "reduce_percent" || e.operation === "reduce_flat") {
        (result as Record<string, number>)[key] = current - e.value;
      }
    }
  }

  return result;
}
