import { unstable_cache } from "next/cache";
import { fetchAllCharacters, type GenshinCharacter } from "@/lib/genshin";
import { fetchLunarisVersion, fetchLunarisCharList } from "@/lib/lunaris";

async function lunarisRoster() {
  const version = (await fetchLunarisVersion()).version;
  return fetchLunarisCharList(version);
}

/** Nations the genshin-db API hasn't published yet (newest characters).
    Keyed by lowercased character name so the auto roster stays authoritative. */
const NATION_OVERRIDES: Record<string, string> = {
  odette: "Snezhnaya",
  sandrone: "Snezhnaya",
  alyosha: "Snezhnaya",
};

function nationOf(name: string, db: string | undefined): string {
  return NATION_OVERRIDES[name.toLowerCase()] ?? db ?? "";
}

const getCharacters = unstable_cache(
  async () => {
    try {
      // Primary roster comes live from the versioned lunaris charlist — names,
      // rarity, element, weapon type and artwork auto-update with each patch.
      // The genshin-db API supplies the metadata (birthday, nation, title,
      // release, description), which it auto-refreshes a day or two after each
      // patch. No manual roster or supplement to maintain.
      const [lunaris, meta] = await Promise.all([
        lunarisRoster(),
        fetchAllCharacters(),
      ]);

      const metaByName = new Map(meta.map((c) => [c.name.toLowerCase(), c]));

      const characters: GenshinCharacter[] = lunaris.map((c) => {
        const m = metaByName.get(c.name.toLowerCase());
        return {
          name: c.name,
          id: c.id,
          title: m?.title ?? "",
          vision: c.vision,
          weapon: c.weapon,
          nation: nationOf(c.name, m?.nation),
          affiliation: m?.affiliation ?? "",
          rarity: c.rarity,
          release: m?.release ?? "",
          birthday: m?.birthday ?? "",
          description: m?.description ?? "",
          portrait: c.portrait,
          icon: c.icon,
          stats: c.stats,
        } satisfies GenshinCharacter;
      });

      characters.sort((a, b) => a.name.localeCompare(b.name));
      return { data: characters, error: null };
    } catch (err) {
      // Fallback: the auto lunaris roster still works on its own, so the API
      // never goes empty even if the metadata source is down.
      try {
        const roster = await lunarisRoster();
        const characters: GenshinCharacter[] = roster.map((c) => ({
          name: c.name,
          id: c.id,
          title: "",
          vision: c.vision,
          weapon: c.weapon,
          nation: nationOf(c.name, ""),
          affiliation: "",
          rarity: c.rarity,
          release: "",
          birthday: "",
          description: "",
          portrait: c.portrait,
          icon: c.icon,
          stats: c.stats,
        }));
        characters.sort((a, b) => a.name.localeCompare(b.name));
        return {
          data: characters,
          error: err instanceof Error ? err.message : "Unknown error",
        };
      } catch {
        return { data: [], error: "All data sources unavailable" };
      }
    }
  },
  ["genshin-characters"],
  { revalidate: 3600 }
);

export async function GET() {
  const { data, error } = await getCharacters();

  const result: {
    data: GenshinCharacter[];
    error: string | null;
    fetchedAt: string;
    source: string;
  } = {
    data,
    error,
    fetchedAt: new Date().toISOString(),
    source:
      "api.lunaris.moe (auto roster) + genshin-db API (auto metadata & birthdays)",
  };

  return Response.json(result, {
    headers: {
      "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
