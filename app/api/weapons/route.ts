import { unstable_cache } from "next/cache";
import {
  fetchLunarisVersion,
  fetchLunarisWeaponList,
  type LunarisWeapon,
} from "@/lib/lunaris";

const getWeapons = unstable_cache(
  async () => {
    const version = (await fetchLunarisVersion()).version;
    const raw = await fetchLunarisWeaponList(version);
    /* lunaris lists some picks twice (both "useless blade" and forged state,
       plus variant weapon prompts like "weapon-sword") — keep the first,
       highest-rarity occurrence so React keys stay unique. */
    const seen = new Set<string>();
    const weapons = raw
      .slice()
      .sort((a, b) => b.rarity - a.rarity)
      .filter((w) => {
        if (!w.id) return false;
        if (seen.has(w.id)) return false;
        seen.add(w.id);
        return true;
      });
    weapons.sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name));
    return { weapons, version };
  },
  ["lunaris-weapons"],
  { revalidate: 3600 }
);

export async function GET() {
  try {
    const { weapons, version } = await getWeapons();
    return Response.json(
      {
        data: weapons satisfies LunarisWeapon[],
        version,
        error: null,
        fetchedAt: new Date().toISOString(),
        source: "api.lunaris.moe (auto weaponlist — base ATK at Lv90)",
      },
      {
        headers: {
          "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err) {
    return Response.json(
      {
        data: [],
        version: "",
        error: err instanceof Error ? err.message : "Unknown error",
        fetchedAt: new Date().toISOString(),
        source: "api.lunaris.moe",
      },
      { status: 502 }
    );
  }
}
