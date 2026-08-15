import { unstable_cache } from "next/cache";

const GDB_TALENTS =
  "https://genshin-db-api.vercel.app/api/v5/talents?query=";

export type TalentParam = {
  /** Human label from the game, e.g. "1-Hit DMG|{param1:F1P}". */
  label: string;
  /** Multiplier per talent level (index 0 = level 1 ... 14 = level 15). */
  params: Record<string, number[]>;
};

export type TalentSkill = {
  key: "combat1" | "combat2" | "combat3";
  name: string;
  description: string;
  params: TalentParam[];
};

type RawTalent = {
  name?: string;
  combat1?: { name?: string; info?: string; description?: string; attributes?: { labels?: string[]; parameters?: Record<string, number[]> } };
  combat2?: { name?: string; info?: string; description?: string; attributes?: { labels?: string[]; parameters?: Record<string, number[]> } };
  combat3?: { name?: string; info?: string; description?: string; attributes?: { labels?: string[]; parameters?: Record<string, number[]> } };
};

const IS_MULT = /F[0-9]*P/;
const IS_TIME = /F[0-9]*s/;

function isPercentageValue(raw: string): boolean {
  return IS_MULT.test(raw);
}

function isTimeValue(raw: string): boolean {
  return IS_TIME.test(raw);
}

function toParams(
  labels: string[] | undefined,
  parameters: Record<string, number[]> | undefined
): TalentParam[] {
  if (!labels || !parameters) return [];
  return labels
    .map((label) => {
      const m = /\{(param\d+):([^}]+)\}/.exec(label);
      if (!m) return null;
      const [, key, fmt] = m;
      const values = parameters[key];
      if (!values) return null;
      return { label, fmt, values };
    })
    .filter((x): x is { label: string; fmt: string; values: number[] } => x !== null)
    .filter((x) => isPercentageValue(x.fmt) || isTimeValue(x.fmt))
    .map((x) => ({
      /* Strip internal formatting tokens: "Skill DMG|{param1:F1P}" → "Skill DMG" */
      label: x.label.replace(/\|?\{[^}]+\}/g, "").trim(),
      params: { [x.fmt]: x.values },
    }));
}

function parseSkill(
  key: "combat1" | "combat2" | "combat3",
  skill: RawTalent[keyof Pick<RawTalent, "combat1" | "combat2" | "combat3">]
): TalentSkill | null {
  if (!skill?.name) return null;
  return {
    key,
    name: skill.name,
    description: (skill.info ?? skill.description ?? "").trim(),
    params: toParams(skill.attributes?.labels, skill.attributes?.parameters),
  };
}

const fetchTalents = unstable_cache(
  async (char: string): Promise<TalentSkill[]> => {
    const res = await fetch(`${GDB_TALENTS}${encodeURIComponent(char)}&matchCategories=true&queryLanguages=english`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) throw new Error("Failed to fetch talents");
    const raw: RawTalent = await res.json();

    const skills: TalentSkill[] = [];
    for (const key of ["combat1", "combat2", "combat3"] as const) {
      const parsed = parseSkill(key, raw[key]);
      if (parsed && parsed.params.length > 0) skills.push(parsed);
    }
    return skills;
  },
  ["genshin-talents-v2"],
  { revalidate: 86400 }
);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const char = (url.searchParams.get("char") ?? url.searchParams.get("character"))?.trim() ?? "";

  if (!char) {
    return Response.json({ error: "Missing ?char= parameter" }, { status: 400 });
  }

  try {
    const talents = await fetchTalents(char);
    return Response.json(
      { char, talents, error: null },
      {
        headers: {
          "Cache-Control": "s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch (err) {
    return Response.json(
      {
        char,
        talents: [],
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 502 }
    );
  }
}
