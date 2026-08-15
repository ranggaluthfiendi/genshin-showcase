import { unstable_cache } from "next/cache";
import type { BuffDef, FoodCat } from "@/lib/damage";

/* Project Amber (gi.yatta.moe) is the authoritative food source — it is
   complete (includes Escoffier passive dishes like Gilded Hall that
   genshin-db-api omits) and always tracks the latest game version. */

type AmberFoodListItem = {
  id: number;
  name: string;
  rank: number;
  icon: string;
  effectIcon: string;
  route: string;
};

type AmberFoodDetail = {
  name: string;
  rank: number;
  icon: string;
  recipe?: {
    effect?: Record<string, string>;
    effectIcon?: string;
  };
};

const AMBER_LIST = "https://gi.yatta.moe/api/v2/EN/food";

/** Buff categories that can carry a stat a showcase player cares about. */
const DAMAGE_ICONS = new Set([
  "UI_Buff_Item_Atk_Add",
  "UI_Buff_Item_Atk_CritRate",
  "UI_Buff_Item_Crit",
  "UI_Buff_Item_Enchant_Phys",
  "UI_Buff_Item_Enchant_Element",
  "UI_Buff_Item_Def_Add",
  "UI_Buff_Item_Hp_Add",
  "UI_Buff_Item_Defence_Add",
  "UI_Buff_Item_DefAndHp",
  "UI_Buff_Item_EM",
]);

/** Effect icons for the other two in-game food categories — Recovery
    (health/revive dishes) and Adventure (stamina dishes). */
const RECOVERY_ICONS = new Set([
  "UI_Buff_Item_Recovery_HpAdd",
  "UI_Buff_Item_Recovery_HpAddAll",
  "UI_Buff_Item_Recovery_Revive",
]);

const ADVENTURE_ICONS = new Set([
  "UI_Buff_Item_Other_SPReduceConsume",
  "UI_Buff_Item_Other_SPAdd",
  "UI_Buff_Item_Adventure",
]);

function foodCategoryOf(icon: string): FoodCat | undefined {
  if (DAMAGE_ICONS.has(icon)) {
    /* Defense-type icons carry the DEF/HP/ER/Shield group — the rest are
       offensive (ATK/CRIT/Phys DMG/EM). Elemental-DMG glyphs get refined
       by the parsed stats below. */
    if (
      icon.includes("Def") ||
      icon.includes("Hp_Add") ||
      icon.includes("DefAndHp") ||
      icon.includes("Defence")
    ) {
      return "defensive";
    }
    return "offensive";
  }
  if (RECOVERY_ICONS.has(icon)) {
    return icon.includes("Revive") ? "revival" : "recovery";
  }
  if (ADVENTURE_ICONS.has(icon)) return "stamina";
  return undefined;
}

/** Prefer the parsed stats over the icon: an ER / HP / DEF-only dish must
    land in Defensive even if its icon is an offensive glyph, and a dish that
    only carries elemental DMG (potion-style) belongs to Elemental. */
function refinedCategory(
  iconCat: FoodCat | undefined,
  parsed: Partial<BuffDef>
): FoodCat | undefined {
  const hasOffensive = !!(
    parsed.atkFlat ||
    parsed.atkPct ||
    parsed.critRate ||
    parsed.critDmg ||
    parsed.em ||
    parsed.resShred ||
    parsed.resShredPhys
  );
  const hasDefensive = !!(
    parsed.defPct || parsed.defFlat || parsed.hpPct || parsed.hpFlat || parsed.er
  );
  const hasElemDmg = !!parsed.dmgBonus && !parsed.dmgBonusPhys && !hasOffensive;
  if (hasDefensive && !hasOffensive) return "defensive";
  if (hasElemDmg && !hasDefensive) return "elemental";
  if (hasOffensive) return "offensive";
  if (hasDefensive) return "defensive";
  /* sheer-cold resistance dishes carry no stat — detect by effect text. */
  if (iconCat === undefined) return undefined;
  return iconCat;
}

/** Elemental DMG potions: yatta exposes them as materials without effect
    text, so they are curated here (all are a flat +25% DMG bonus). */
const POTION_BUFFS: BuffDef[] = [
  { id: "potion-pyro", name: "Flaming Essential Oil", group: "food", desc: "+25% Pyro DMG", dmgBonus: 25, icon: "https://gi.yatta.moe/assets/UI/UI_ItemIcon_111013.png" },
  { id: "potion-hydro", name: "Streaming Essential Oil", group: "food", desc: "+25% Hydro DMG", dmgBonus: 25, icon: "https://gi.yatta.moe/assets/UI/UI_ItemIcon_111014.png" },
  { id: "potion-cryo", name: "Frosting Essential Oil", group: "food", desc: "+25% Cryo DMG", dmgBonus: 25, icon: "https://gi.yatta.moe/assets/UI/UI_ItemIcon_111015.png" },
  { id: "potion-anemo", name: "Gushing Essential Oil", group: "food", desc: "+25% Anemo DMG", dmgBonus: 25, icon: "https://gi.yatta.moe/assets/UI/UI_ItemIcon_111016.png" },
  { id: "potion-electro", name: "Shocking Essential Oil", group: "food", desc: "+25% Electro DMG", dmgBonus: 25, icon: "https://gi.yatta.moe/assets/UI/UI_ItemIcon_111017.png" },
  { id: "potion-geo", name: "Unmoving Essential Oil", group: "food", desc: "+25% Geo DMG", dmgBonus: 25, icon: "https://gi.yatta.moe/assets/UI/UI_ItemIcon_111018.png" },
  { id: "potion-dendro", name: "Forest Essential Oil", group: "food", desc: "+25% Dendro DMG", dmgBonus: 25, icon: "https://gi.yatta.moe/assets/UI/UI_ItemIcon_111019.png" },
];

const kebab = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Strip "<color=#3399CCFF>"-style markup from effect text. */
function stripColor(text: string): string {
  return text.replace(/<color=#[0-9a-fA-F]{8}>/g, "").replace(/<\/color>/g, "");
}

/** Take the "delicious" (max) end of a "260–372" / "8–12%" style range.
    The API uses an en dash; normalise it before splitting. */
function maxOf(range: string): number {
  const nums = range.replace(/,/g, "").split(/[–\-]/).map(Number);
  return Math.max(...nums.filter((n) => !isNaN(n)));
}

/** Parse "Increases all party members' ATK by 260–372 and CRIT Rate by
    8–12%..." into damage stats. Ranges resolve to the delicious tier. */
function parseEffect(raw: string): Partial<BuffDef> {
  const effect = stripColor(raw);
  const out: Partial<BuffDef> = {};
  const R = "[\\d.,]+(?:[–\\-][\\d.,]+)?";

  const atkFlat = new RegExp(`ATK by (${R})(?![\\d%])`).exec(effect);
  if (atkFlat) out.atkFlat = maxOf(atkFlat[1]);

  const atkPct = new RegExp(`ATK by (${R})%`).exec(effect);
  if (atkPct) out.atkPct = maxOf(atkPct[1]);

  const cr = new RegExp(`CRIT Rate by (${R})%`).exec(effect);
  if (cr) out.critRate = maxOf(cr[1]);

  const cd = new RegExp(`CRIT DMG by (${R})%`).exec(effect);
  if (cd) out.critDmg = maxOf(cd[1]);

  const phys = new RegExp(`Physical DMG by (${R})%`).exec(effect);
  if (phys) out.dmgBonusPhys = maxOf(phys[1]);

  const elem = new RegExp(
    `(?:Elemental|Pyro|Hydro|Cryo|Electro|Dendro|Geo|Anemo) DMG(?: Bonus)? by (${R})%`
  ).exec(effect);
  if (elem) out.dmgBonus = maxOf(elem[1]);

  const defPct = new RegExp(`DEF by (${R})%`).exec(effect);
  if (defPct) out.defPct = maxOf(defPct[1]);

  const defFlat = new RegExp(`DEF by (${R})(?!\\d|%)`).exec(effect);
  if (defFlat && !defPct) out.defFlat = maxOf(defFlat[1]);

  const hpPct = new RegExp(`Max HP by (${R})%`).exec(effect);
  if (hpPct) out.hpPct = maxOf(hpPct[1]);

  const hpFlat = new RegExp(`Max HP by (${R})(?!\\d|%)`).exec(effect);
  if (hpFlat && !hpPct) out.hpFlat = maxOf(hpFlat[1]);

  const em = new RegExp(`Elemental Mastery by (${R})`).exec(effect);
  if (em) out.em = maxOf(em[1]);

  /* Energy Recharge % — a few dishes (e.g. hash browns) give it. */
  const er = new RegExp(`Energy Recharge by (${R})%`).exec(effect);
  if (er) out.er = maxOf(er[1]);

  return out;
}

/** Return every food on Amber's list — no filter. Recovery/adventure and any
 *  dish with an unknown icon still show up (a 1-slot category row with no
 *  damage stats, so the full dish list is always browsable). */
async function fetchList(): Promise<AmberFoodListItem[]> {
  const res = await fetch(AMBER_LIST, { next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`amber food list ${res.status}`);
  const json = await res.json();
  const items = json?.data?.items;
  if (!items) throw new Error("amber food list: missing data");
  return (Object.values(items) as AmberFoodListItem[]).filter((f) => !!f);
}

async function fetchDetail(id: number): Promise<AmberFoodDetail | null> {
  try {
    const res = await fetch(`https://gi.yatta.moe/api/v2/EN/food/${id}`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data ?? null;
  } catch {
    return null;
  }
}

/** Run `fn` over items with limited concurrency. */
async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

const getFoods = unstable_cache(
  async () => {
    try {
      const list = await fetchList();
      const details = await mapLimit(list, 12, (f) => fetchDetail(f.id));

      const foods: BuffDef[] = [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const detail = details[i];
        const effect = Object.values(detail?.recipe?.effect ?? {}).join(" ");
        if (!effect) continue;

        const parsed = parseEffect(effect);
        const cat = refinedCategory(foodCategoryOf(item.effectIcon), parsed);
        /* every dish is kept regardless of stat — recovery, adventure and
           anything with an unrecognised icon simply sorts into its category
           via ShowcaseTab's fallbacks. */

        foods.push({
          id: kebab(item.name),
          name: item.name,
          group: "food",
          cat,
          desc: stripColor(effect).replace(/\s+/g, " ").trim(),
          icon: item.icon
            ? `https://gi.yatta.moe/assets/UI/${item.icon}.png`
            : undefined,
          ...parsed,
        } as BuffDef);
      }

      const potions: BuffDef[] = POTION_BUFFS.map((p) => ({ ...p, cat: "potion" }));

      const merged = [...foods, ...potions].sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      return { data: merged, error: null };
    } catch (err) {
      return {
        data: POTION_BUFFS,
        error: err instanceof Error ? err.message : "Unknown error",
      };
    }
  },
  ["amber-foods"],
  { revalidate: 86400 }
);

export async function GET() {
  const { data, error } = await getFoods();

  const result: {
    data: BuffDef[];
    error: string | null;
    fetchedAt: string;
    source: string;
  } = {
    data,
    error,
    fetchedAt: new Date().toISOString(),
    source: "Project Amber (gi.yatta.moe) — complete food list, delicious tier values",
  };

  return Response.json(result, {
    headers: {
      "Cache-Control": "s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
