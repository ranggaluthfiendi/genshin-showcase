import { unstable_cache } from "next/cache";

export type ConstellationRaw = {
  name: string;
  c1?: { name: string; description: string };
  c2?: { name: string; description: string };
  c3?: { name: string; description: string };
  c4?: { name: string; description: string };
  c5?: { name: string; description: string };
  c6?: { name: string; description: string };
  images?: {
    filename_c1?: string;
    filename_c2?: string;
    filename_c3?: string;
    filename_c4?: string;
    filename_c5?: string;
    filename_c6?: string;
  };
};

export type ConstellationEntry = {
  level: number;
  name: string;
  description: string;
  icon: string;
};

const GDB_CONSTELLATIONS =
  "https://genshin-db-api.vercel.app/api/v5/constellations?query=";

const ENKA = "https://enka.network/ui";

const fetchConstellations = unstable_cache(
  async (char: string): Promise<ConstellationEntry[]> => {
    const res = await fetch(
      `${GDB_CONSTELLATIONS}${encodeURIComponent(char)}&matchCategories=false&queryLanguages=english`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) throw new Error("Failed to fetch constellations");
    const raw: ConstellationRaw = await res.json();
    const out: ConstellationEntry[] = [];
    for (let lv = 1; lv <= 6; lv++) {
      const c = raw[`c${lv}` as keyof ConstellationRaw] as
        | { name?: string; description?: string }
        | undefined;
      const iconFile = raw.images?.[`filename_c${lv}` as keyof typeof raw.images];
      if (!c?.name || !c.description) continue;
      out.push({
        level: lv,
        name: c.name,
        description: c.description,
        icon: iconFile ? `${ENKA}/${iconFile}.png` : "",
      });
    }
    return out;
  },
  ["genshin-constellations"],
  { revalidate: 86400 }
);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const char = url.searchParams.get("char")?.trim() ?? "";
  if (!char) {
    return Response.json({ error: "Missing ?char= parameter" }, { status: 400 });
  }
  try {
    const constellations = await fetchConstellations(char);
    return Response.json(
      { char, constellations, error: null },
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
        constellations: [],
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 502 }
    );
  }
}
