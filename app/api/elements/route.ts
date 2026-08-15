import { unstable_cache } from "next/cache";

export type ElementEntry = {
  name: string;
  /** Inline data-URI icon (small, free, no CDN dependency). */
  icon: string;
  color: string;
};

const ELEMENT_NAMES = [
  "Anemo",
  "Geo",
  "Electro",
  "Dendro",
  "Hydro",
  "Pyro",
  "Cryo",
];

const getElements = unstable_cache(
  async () => {
    try {
      const elements: ElementEntry[] = [];
      for (const name of ELEMENT_NAMES) {
        const res = await fetch(
          `https://genshin-db-api.vercel.app/api/v5/elements?query=${encodeURIComponent(
            name
          )}&queryLanguages=english`,
          { next: { revalidate: 86400 } }
        );
        if (!res.ok) continue;
        const raw = await res.json();
        const icon =
          raw?.images?.base64 ||
          `data:image/svg+xml,${encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><text y="18" font-size="16" font-family="sans-serif" text-anchor="middle">✦</text></svg>`
          )}`;
        elements.push({
          name,
          icon,
          color: raw?.color ?? "#ffffff",
        });
      }
      return { data: elements, error: null };
    } catch (err) {
      return {
        data: [],
        error: err instanceof Error ? err.message : "Unknown error",
      };
    }
  },
  ["genshin-elements"],
  { revalidate: 86400 }
);

export async function GET() {
  const { data, error } = await getElements();
  return Response.json(
    { data, error, fetchedAt: new Date().toISOString(), source: "genshin-db API" },
    {
      headers: {
        "Cache-Control": "s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}
