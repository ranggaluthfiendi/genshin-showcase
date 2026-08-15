import { unstable_cache } from "next/cache";
import {
  fetchLunarisVersion,
  fetchLunarisCharList,
  fetchLunarisWeaponList,
  patchOfVersion,
} from "@/lib/lunaris";

const getLatest = unstable_cache(
  async () => {
    const v = await fetchLunarisVersion();
    const version = v.version;
    const [characters, weapons] = await Promise.all([
      fetchLunarisCharList(version),
      fetchLunarisWeaponList(version),
    ]);
    return {
      version,
      patch: patchOfVersion(version),
      characters,
      weapons,
      updatedAt: new Date().toISOString(),
    };
  },
  ["lunaris-latest"],
  { revalidate: 3600 }
);

export async function GET() {
  try {
    const data = await getLatest();
    return Response.json(
      { ...data, error: null },
      {
        headers: {
          "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err) {
    return Response.json(
      {
        version: "",
        patch: "",
        characters: [],
        weapons: [],
        updatedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 502 }
    );
  }
}
