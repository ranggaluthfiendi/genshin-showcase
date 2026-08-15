import { getArtifactData, type ArtifactEntry } from "@/lib/artifact-data";

export type { ArtifactEntry };

export async function GET() {
  const { data, error, version, lunarisCount } = await getArtifactData();
  return Response.json(
    {
      data: data satisfies ArtifactEntry[],
      error,
      fetchedAt: new Date().toISOString(),
      source: "genshin-db API (effect text) + lunaris artifactlist (set index)",
      version,
      versionLabel: version ? `7.0 (${version})` : "",
      lunarisSets: lunarisCount,
      needsEffectText: data.filter((a) => a.needsEffectText).length,
    },
    {
      headers: {
        "Cache-Control": "s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}