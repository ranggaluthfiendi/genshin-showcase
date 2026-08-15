import { unstable_cache } from "next/cache";

const GDB_TALENTS =
  "https://genshin-db-api.vercel.app/api/v5/talents?query=";

export type PassiveEntry = {
  key: string;
  name: string;
  text: string;
  /** passive3 is always the exploration/utility trait in genshin-db. */
  isExploration: boolean;
};

type RawPassive = {
  name?: string;
  info?: string;
  description?: string;
} | string;

type RawTalentData = {
  name?: string;
  passive1?: RawPassive;
  passive2?: RawPassive;
  passive3?: RawPassive;
  passive4?: RawPassive;
};

function parsePassive(raw: RawPassive | undefined, key: string, isExploration: boolean): PassiveEntry | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    const text = raw.trim();
    if (!text) return null;
    return { key, name: "", text, isExploration };
  }
  const name = (raw.name ?? "").trim();
  const text = (raw.info ?? raw.description ?? "").trim();
  if (!name && !text) return null;
  return {
    key,
    name: name || (key === "passive3" ? "Utility Passive" : `Passive ${key.replace("passive", "")}`),
    text: text || name,
    isExploration,
  };
}

const fetchPassives = unstable_cache(
  async (char: string): Promise<PassiveEntry[]> => {
    const res = await fetch(
      `${GDB_TALENTS}${encodeURIComponent(char)}&matchCategories=true&queryLanguages=english`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) throw new Error("Failed to fetch passives");
    const raw: RawTalentData = await res.json();
    
    const passives: PassiveEntry[] = [];
    const p1 = parsePassive(raw.passive1, "passive1", false);
    if (p1) passives.push(p1);
    const p2 = parsePassive(raw.passive2, "passive2", false);
    if (p2) passives.push(p2);
    const p3 = parsePassive(raw.passive3, "passive3", true);
    if (p3) passives.push(p3);
    const p4 = parsePassive(raw.passive4, "passive4", false);
    if (p4) passives.push(p4);

    return passives;
  },
  ["genshin-passives-v2"],
  { revalidate: 86400 }
);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const char = url.searchParams.get("char")?.trim() ?? "";

  if (!char) {
    return Response.json({ error: "Missing ?char= parameter" }, { status: 400 });
  }

  try {
    const passives = await fetchPassives(char);
    return Response.json(
      { char, passives, error: null },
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
        passives: [],
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 502 }
    );
  }
}