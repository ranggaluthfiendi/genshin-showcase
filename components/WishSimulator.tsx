/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Dropdown from "./ui/Dropdown";
import { getRarityTheme } from "@/lib/rarity";
import { useLanguage } from "@/components/LanguageProvider";
import { SwordIcon } from "@/components/damage/ui";

type Rarity = 3 | 4 | 5;

type WishItem = {
  id: string;
  name: string;
  rarity: Rarity;
  kind: "Character" | "Weapon";
  img: string;
  patch: string;
};

type PullResult = WishItem & {
  fiveStar: boolean;
  banner: BannerType;
  epitomized?: boolean;
};

type BannerType = "character" | "weapon" | "chronicle" | "standard";

const API = "https://genshin.jmp.blue";
const LUNARIS = "https://api.lunaris.moe/data/assets";

const yattaPortrait = (ui: string) =>
  `${LUNARIS}/gachaimg/UI_Gacha_AvatarImg_${ui}.webp`;
const yattaIcon = (ui: string) =>
  `${LUNARIS}/avataricon/UI_AvatarIcon_${ui}.webp`;
const weaponImg = (id: string) => `${API}/weapons/${id}/icon`;
const weaponImg5 = (icon: string) =>
  `${LUNARIS}/weaponicon/UI_EquipIcon_${icon}.webp`;

const w5 = (
  id: string,
  name: string,
  icon: string,
  patch: string
): WishItem => ({
  id,
  name,
  rarity: 5,
  kind: "Weapon",
  img: weaponImg5(icon),
  patch,
});

const IMG_FALLBACK =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400'><rect width='300' height='400' fill='#0d1830'/><path d='M150 120 L190 150 L150 180 L110 150 Z' fill='#c08a35' opacity='0.85'/><rect x='90' y='230' width='120' height='2' fill='#c08a35' opacity='0.4'/><text x='150' y='215' font-family='serif' font-size='22' fill='#f4cd68' text-anchor='middle'>★</text></svg>"
  );

const onImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
  const el = e.currentTarget;
  if (el.src !== IMG_FALLBACK) {
    el.onerror = null;
    el.src = IMG_FALLBACK;
  }
};

const RARITY_COLORS: Record<Rarity, string> = {
  3: "#5f9ee8",
  4: "#b56ee0",
  5: "#f4cd68",
};

/* ============ LIVE DATA (auto-updating roster from lunaris) ============ */

type LiveChar = {
  id: string;
  name: string;
  rarity: number;
  vision: string;
  weapon: string;
  portrait: string;
  icon: string;
  special?: boolean;
};

type LivePayload = {
  version: string;
  patch: string;
  characters: LiveChar[];
};

let wishCache: Promise<LivePayload | null> | null = null;

function fetchWishLive(): Promise<LivePayload | null> {
  if (!wishCache) {
    wishCache = fetch("/api/genshin/latest")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) =>
        d && Array.isArray(d.characters) && d.characters.length > 0 ? d : null
      )
      .catch(() => null);
  }
  return wishCache;
}

const kebab = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/**
 * Characters that exist in the roster data but can NEVER be pulled from any
 * wish banner: collab and test/NPC placeholders. Blocked by id (not just the
 * `special` flag) so stale cached API payloads can't leak them back in.
 */
const NON_WISHABLE_IDS = new Set(["aloy", "manekin", "manekina"]);

function sortVersions(a: string, b: string): number {
  const va = a.split(".").map(Number);
  const vb = b.split(".").map(Number);
  return va[0] - vb[0] || va[1] - vb[1];
}

/* ============ POOLS ============ */

/**
 * All limited 5★ characters (1.0 → 6.7). Images always come from the
 * enka.network CDN keyed by Enka's internal UI name, so portraits stay
 * up to date with each new Genshin patch.
 */
const L5: [string, string, string, string][] = [
  ["venti", "Venti", "Venti", "1.0"],
  ["klee", "Klee", "Klee", "1.0"],
  ["zhongli", "Zhongli", "Zhongli", "1.1"],
  ["tartaglia", "Tartaglia", "Tartaglia", "1.1"],
  ["albedo", "Albedo", "Albedo", "1.2"],
  ["ganyu", "Ganyu", "Ganyu", "1.2"],
  ["xiao", "Xiao", "Xiao", "1.3"],
  ["hu-tao", "Hu Tao", "Hutao", "1.3"],
  ["eula", "Eula", "Eula", "1.5"],
  ["kazuha", "Kazuha", "Kazuha", "1.6"],
  ["ayaka", "Ayaka", "Ayaka", "2.0"],
  ["yoimiya", "Yoimiya", "Yoimiya", "2.0"],
  ["raiden", "Raiden Shogun", "Shougun", "2.1"],
  ["kokomi", "Sangonomiya Kokomi", "Kokomi", "2.1"],
  ["itto", "Arataki Itto", "Itto", "2.3"],
  ["shenhe", "Shenhe", "Shenhe", "2.4"],
  ["yae-miko", "Yae Miko", "Yae", "2.5"],
  ["ayato", "Kamisato Ayato", "Ayato", "2.6"],
  ["yelan", "Yelan", "Yelan", "2.7"],
  ["cyno", "Cyno", "Cyno", "3.1"],
  ["nilou", "Nilou", "Nilou", "3.1"],
  ["nahida", "Nahida", "Nahida", "3.2"],
  ["wanderer", "Wanderer", "Wanderer", "3.3"],
  ["alhaitham", "Alhaitham", "Alhatham", "3.4"],
  ["baizhu", "Baizhu", "Baizhuer", "3.6"],
  ["lyney", "Lyney", "Liney", "4.0"],
  ["neuvillette", "Neuvillette", "Neuvillette", "4.1"],
  ["wriothesley", "Wriothesley", "Wriothesley", "4.1"],
  ["furina", "Furina", "Furina", "4.2"],
  ["navia", "Navia", "Navia", "4.3"],
  ["xianyun", "Xianyun", "Liuyun", "4.4"],
  ["chiori", "Chiori", "Chiori", "4.5"],
  ["arlecchino", "Arlecchino", "Arlecchino", "4.6"],
  ["clorinde", "Clorinde", "Clorinde", "4.7"],
  ["sigewinne", "Sigewinne", "Sigewinne", "4.7"],
  ["emilie", "Emilie", "Emilie", "4.8"],
  ["mualani", "Mualani", "Mualani", "5.0"],
  ["kinich", "Kinich", "Kinich", "5.0"],
  ["xilonen", "Xilonen", "Xilonen", "5.1"],
  ["chasca", "Chasca", "Chasca", "5.2"],
  ["mavuika", "Mavuika", "Mavuika", "5.3"],
  ["citlali", "Citlali", "Citlali", "5.3"],
  ["mizuki", "Yumemizuki Mizuki", "Mizuki", "5.4"],
  ["varesa", "Varesa", "Varesa", "5.5"],
  ["escoffier", "Escoffier", "Escoffier", "5.6"],
  ["skirk", "Skirk", "SkirkNew", "5.7"],
  ["ineffa", "Ineffa", "Ineffa", "5.8"],
  ["lauma", "Lauma", "Lauma", "6.0"],
  ["flins", "Flins", "Flins", "6.0"],
  ["nefer", "Nefer", "Nefer", "6.1"],
  ["durin", "Durin", "Durin", "6.2"],
  ["zibai", "Zibai", "Zibai", "6.3"],
  ["varka", "Varka", "Varka", "6.4"],
  ["linnea", "Linnea", "Linnea", "6.5"],
  ["lohen", "Lohen", "Lohen", "6.6"],
  ["nicole", "Nicole", "Nicole", "6.6"],
  ["sandrone", "Sandrone", "MarionetteNew", "6.7"],
  ["columbina", "Columbina", "Columbina", "6.7"],
  ["odette", "Odette", "Odette", "7.0"],
];

const FEATURED_5: WishItem[] = L5.map(([id, name, ui, patch]) => ({
  id,
  name,
  rarity: 5,
  kind: "Character",
  img: yattaPortrait(ui),
  patch,
}));

const STANDARD_5_CHAR: WishItem[] = [
  ["diluc", "Diluc", "Diluc", "1.0"],
  ["jean", "Jean", "Qin", "1.0"],
  ["keqing", "Keqing", "Keqing", "1.0"],
  ["mona", "Mona", "Mona", "1.0"],
  ["qiqi", "Qiqi", "Qiqi", "1.0"],
  ["tighnari", "Tighnari", "Tighnari", "3.0"],
  ["dehya", "Dehya", "Dehya", "3.5"],
].map(([id, name, ui, patch]) => ({
  id,
  name,
  rarity: 5,
  kind: "Character",
  img: yattaPortrait(ui),
  patch,
}));

const STANDARD_5_WEAPON: WishItem[] = [
  w5("amos-bow", "Amos' Bow", "Bow_Amos", "1.0"),
  w5("aquila-favonia", "Aquila Favonia", "Sword_Falcon", "1.0"),
  w5("lost-prayer", "Lost Prayer to the Sacred Winds", "Catalyst_Fourwinds", "1.0"),
  w5("primordial-jade-spear", "Primordial Jade Winged-Spear", "Pole_Morax", "1.1"),
  w5("skyward-blade", "Skyward Blade", "Sword_Dvalin", "1.0"),
  w5("skyward-harp", "Skyward Harp", "Bow_Dvalin", "1.0"),
  w5("skyward-pride", "Skyward Pride", "Claymore_Dvalin", "1.0"),
  w5("skyward-atlas", "Skyward Atlas", "Catalyst_Dvalin", "1.0"),
  w5("skyward-spine", "Skyward Spine", "Pole_Dvalin", "1.0"),
  w5("wolf-gravestone", "Wolf's Gravestone", "Claymore_Wolfmound", "1.0"),
];

/**
 * Authoritative banner history: which limited 5★ characters were featured
 * in every version (1.0 → 7.0), resolved from lunaris.moe/data/banners.json
 * (each patch = the 4 characters across both phases). Keys use the short
 * curated ids so they resolve straight through the roster maps below.
 */
const BANNER_HISTORY: Record<string, string[]> = {
  "1.0": ["venti", "klee"],
  "1.1": ["tartaglia", "zhongli"],
  "1.2": ["albedo", "ganyu"],
  "1.3": ["xiao", "keqing", "hu-tao"],
  "1.4": ["venti", "tartaglia"],
  "1.5": ["zhongli", "eula"],
  "1.6": ["klee", "kazuha"],
  "2.0": ["ayaka", "yoimiya"],
  "2.1": ["raiden", "kokomi"],
  "2.2": ["tartaglia", "hu-tao"],
  "2.3": ["eula", "albedo", "itto"],
  "2.4": ["shenhe", "xiao", "ganyu", "zhongli"],
  "2.5": ["yae-miko", "kokomi", "raiden"],
  "2.6": ["ayato", "venti", "ayaka"],
  "2.7": ["yelan", "xiao", "itto"],
  "2.8": ["kazuha", "klee", "yoimiya"],
  "3.0": ["tighnari", "zhongli", "ganyu", "kokomi"],
  "3.1": ["cyno", "venti", "nilou", "albedo"],
  "3.2": ["nahida", "yoimiya", "yae-miko", "tartaglia"],
  "3.3": ["wanderer", "itto", "ayato", "raiden"],
  "3.4": ["alhaitham", "xiao", "yelan", "hu-tao"],
  "3.5": ["dehya", "cyno", "shenhe", "ayaka"],
  "3.6": ["nilou", "nahida", "baizhu", "ganyu"],
  "3.7": ["yae-miko", "yoimiya", "alhaitham", "kazuha"],
  "3.8": ["eula", "klee", "wanderer", "kokomi"],
  "4.0": ["lyney", "yelan", "tartaglia", "zhongli"],
  "4.1": ["neuvillette", "hu-tao", "wriothesley", "venti"],
  "4.2": ["furina", "baizhu", "ayato", "cyno"],
  "4.3": ["navia", "ayaka", "raiden", "yoimiya"],
  "4.4": ["xianyun", "nahida", "yae-miko", "xiao"],
  "4.5": ["chiori", "itto", "neuvillette", "kazuha"],
  "4.6": ["arlecchino", "lyney", "baizhu", "wanderer"],
  "4.7": ["clorinde", "alhaitham", "sigewinne", "furina"],
  "4.8": ["navia", "nilou", "emilie", "yelan"],
  "5.0": ["mualani", "kazuha", "kinich", "raiden"],
  "5.1": ["xilonen", "chiori", "nahida", "hu-tao"],
  "5.2": ["chasca", "lyney", "neuvillette", "zhongli"],
  "5.3": ["mavuika", "citlali", "arlecchino", "clorinde"],
  "5.4": ["mizuki", "sigewinne", "wriothesley", "furina"],
  "5.5": ["varesa", "xianyun", "xilonen", "venti"],
  "5.6": ["escoffier", "navia", "kinich", "raiden"],
  "5.7": ["skirk", "shenhe", "emilie", "mavuika"],
  "5.8": ["ineffa", "citlali", "mualani", "chasca"],
  "6.0": ["lauma", "nahida", "flins", "yelan"],
  "6.1": ["nefer", "furina", "arlecchino", "zhongli"],
  "6.2": ["durin", "venti", "varesa", "xilonen"],
  "6.3": ["columbina", "ineffa", "zibai", "neuvillette"],
  "6.4": ["varka", "flins", "skirk", "escoffier"],
  "6.5": ["linnea", "chasca", "lauma", "nefer"],
  "6.6": ["nicole", "durin", "lohen", "mavuika"],
  "6.7": ["sandrone", "citlali", "raiden", "columbina"],
  "7.0": ["odette", "arlecchino", "ineffa", "flins"],
};

/**
 * Rate-up 4★ characters per patch (first phase). Only ids that exist in the
 * curated 4★ roster are listed; a patch without an entry falls back to the
 * latest patch's set. These drive the character banner's weighted 4★ odds —
 * featured 4★ hold ~50% of the 4★ probability, exactly like the real game.
 */
const BANNER_4_HISTORY: Record<string, string[]> = {
  "1.0": ["fischl", "xiangling", "barbara"],
  "1.1": ["ningguang", "beidou", "chongyun"],
  "1.2": ["sucrose", "bennett", "fischl"],
  "1.3": ["beidou", "xinyan", "chongyun"],
  "1.4": ["rosaria", "sucrose", "fischl"],
  "1.5": ["yanfei", "noelle", "xingqiu"],
  "1.6": ["bennett", "sucrose", "xingqiu"],
  "2.0": ["chongyun", "ningguang", "yanfei"],
  "2.1": ["kujou-sara", "xiangling", "sucrose"],
  "2.2": ["thoma", "chongyun", "yanfei"],
  "2.3": ["bennett", "noelle", "rosaria"],
  "2.4": ["yun-jin", "chongyun", "ningguang"],
  "2.5": ["thoma", "fischl", "gorou"],
  "2.6": ["yun-jin", "xiangling", "fischl"],
  "2.7": ["barbara", "noelle", "yanfei"],
  "2.8": ["heizou", "ningguang", "thoma"],
  "3.0": ["collei", "fischl", "dori"],
  "3.1": ["candace", "kuki-shinobu", "sayu"],
  "3.2": ["layla", "noelle", "razor"],
  "3.3": ["faruzan", "gorou", "yanfei"],
  "3.4": ["yaoyao", "yun-jin", "xinyan"],
  "3.5": ["mika", "bennett", "razor"],
  "3.6": ["kaveh", "layla", "faruzan"],
  "3.7": ["kirara", "chongyun", "sucrose"],
  "3.8": ["mika", "rosaria", "sayu"],
  "4.0": ["lynette", "freminet", "xiangling"],
  "4.1": ["dori", "fischl", "noelle"],
  "4.2": ["charlotte", "collei", "beidou"],
  "4.3": ["chevreuse", "ningguang", "rosaria"],
  "4.4": ["gaming", "faruzan", "noelle"],
  "4.5": ["gorou", "yun-jin", "xingqiu"],
  "4.6": ["lynette", "freminet", "xiangling"],
  "4.7": ["sethos", "chevreuse", "bennett"],
  "4.8": ["ningguang", "kaveh", "kirara"],
  "5.0": ["kachina", "xiangling", "noelle"],
  "5.1": ["sucrose", "gorou", "yanfei"],
  "5.2": ["ororon", "fischl", "beidou"],
  "5.3": ["lan-yan", "chongyun", "noelle"],
  "5.4": ["sucrose", "xingqiu", "sethos"],
  "5.5": ["iansan", "chongyun", "kuki-shinobu"],
  "5.6": ["ifa", "ororon", "chevreuse"],
  "5.7": ["dahlia", "layla", "rosaria"],
  "5.8": ["kaveh", "charlotte", "mika"],
  "6.0": ["aino", "candace", "kirara"],
  "6.1": ["dori", "heizou", "layla"],
  "6.2": ["jahoda", "gaming", "yaoyao"],
  "6.3": ["chevreuse", "freminet", "lan-yan"],
  "6.4": ["illuga", "sethos", "ororon"],
  "6.5": ["ifa", "iansan", "dahlia"],
  "6.6": ["prune", "kaveh", "sucrose"],
  "6.7": ["prune", "mika", "kuki-shinobu"],
  "7.0": ["alyosha", "prune", "dahlia"],
};

/**
 * Featured 4★ weapons per patch for the weapon banner — 5 rate-up weapons
 * (one of each weapon type) like the real Epitome Invocation. The lineup is
 * rotated across the roster per patch so different banners feature different
 * weapons; ids all resolve from FOUR_STAR_WEAPON.
 */
const FOUR_W_POOL: Record<string, string[]> = {
  sword: ["sacrificial-sword", "favonius-sword", "lion-s-roar", "the-flute"],
  claymore: ["sacrificial-greatsword", "favonius-greatsword", "the-bell", "rain-slasher"],
  polearm: ["favonius-lance", "dragon-s-bane"],
  catalyst: ["sacrificial-fragments", "favonius-codex", "the-widsith", "eye-of-perception"],
  bow: ["sacrificial-bow", "favonius-warbow", "rust", "the-stringless"],
};

const BANNER_4W_HISTORY: Record<string, string[]> = Object.fromEntries(
  Object.keys(BANNER_HISTORY).map((patch, i) => [
    patch,
    Object.values(FOUR_W_POOL).map((list) => list[i % list.length]),
  ])
);

const WEAPON_PAIRS: [WishItem, WishItem][] = [
  [
    w5("staff-of-homa", "Staff of Homa", "Pole_Homa", "1.3"),
    w5("aqua-simulacra", "Aqua Simulacra", "Bow_Kirin", "2.6"),
  ],
  [
    w5("mistsplitter", "Mistsplitter Reforged", "Sword_Narukami", "2.0"),
    w5("thundering-pulse", "Thundering Pulse", "Bow_Narukami", "2.0"),
  ],
  [
    w5("engulfing-lightning", "Engulfing Lightning", "Pole_Narukami", "2.1"),
    w5("elegy-for-the-end", "Elegy for the End", "Bow_Widsith", "1.5"),
  ],
  [
    w5("freedom-sworn", "Freedom-Sworn", "Sword_Widsith", "1.6"),
    w5("polar-star", "Polar Star", "Bow_Worldbane", "2.2"),
  ],
  [
    w5("light-of-foliar", "Light of Foliar Incision", "Sword_Ayus", "3.4"),
    w5("staff-of-the-scarlet-sands", "Staff of the Scarlet Sands", "Pole_Deshret", "3.1"),
  ],
  [
    w5("verdict", "Verdict", "Claymore_GoldenVerdict", "4.3"),
    w5("crimson-moon-s-semblance", "Crimson Moon's Semblance", "Pole_BloodMoon", "4.6"),
  ],
  [
    w5("beacon-of-the-reed-sea", "Beacon of the Reed Sea", "Claymore_Deshret", "3.5"),
    w5("calamity-queller", "Calamity Queller", "Pole_Santika", "2.4"),
  ],
  [
    w5("the-first-great-magic", "The First Great Magic", "Bow_Pledge", "4.0"),
    w5("tulaytullah", "Tulaytullah's Remembrance", "Catalyst_Alaya", "3.3"),
  ],
  [
    w5("haran", "Haran Geppaku Futsu", "Sword_Amenoma", "2.6"),
    w5("a-thousand-floating-dreams", "A Thousand Floating Dreams", "Catalyst_Ayus", "3.0"),
  ],
  [
    w5("lumidouce-elegy", "Lumidouce Elegy", "Pole_Muguet", "4.7"),
    w5("cashflow-supervision", "Cashflow Supervision", "Catalyst_Wheatley", "4.1"),
  ],

  /* ===== 5.0 → 7.0 (auto from live lunaris banner history) ===== */

  // 5.0 · Mualani & Kinich / Kazuha & Raiden
  [
    w5("surf-s-up", "Surf's Up", "Catalyst_MechaPufferfish", "5.0"),
    w5("fang-of-the-mountain-king", "Fang of the Mountain King", "Claymore_EmeraldSword", "5.0"),
  ],
  [
    w5("freedom-sworn", "Freedom-Sworn", "Sword_Widsith", "5.0"),
    w5("engulfing-lightning", "Engulfing Lightning", "Pole_Narukami", "5.0"),
  ],
  // 5.1 · Xilonen & Chiori / Nahida & Hu Tao
  [
    w5("peak-patrol-song", "Peak Patrol Song", "Sword_XochitlsTube", "5.1"),
    w5("uraku-misugiri", "Uraku Misugiri", "Sword_Needle", "5.1"),
  ],
  [
    w5("a-thousand-floating-dreams", "A Thousand Floating Dreams", "Catalyst_Ayus", "5.1"),
    w5("staff-of-homa", "Staff of Homa", "Pole_Homa", "5.1"),
  ],
  // 5.2 · Chasca & Lyney / Neuvillette & Zhongli
  [
    w5("astral-vulture-s-crimson-plumage", "Astral Vulture's Crimson Plumage", "Bow_Qoyllorsnova", "5.2"),
    w5("the-first-great-magic", "The First Great Magic", "Bow_Pledge", "5.2"),
  ],
  [
    w5("tome-of-the-eternal-flow", "Tome of the Eternal Flow", "Catalyst_Iudex", "5.2"),
    w5("vortex-vanquisher", "Vortex Vanquisher", "Pole_Kunwu", "5.2"),
  ],
  // 5.3 · Mavuika & Citlali / Arlecchino & Clorinde
  [
    w5("a-thousand-blazing-suns", "A Thousand Blazing Suns", "Claymore_RadianceSword", "5.3"),
    w5("starcaller-s-watch", "Starcaller's Watch", "Catalyst_Figurines", "5.3"),
  ],
  [
    w5("crimson-moon-s-semblance", "Crimson Moon's Semblance", "Pole_BloodMoon", "5.3"),
    w5("absolution", "Absolution", "Sword_Estoc", "5.3"),
  ],
  // 5.4 · Mizuki & Sigewinne / Wriothesley & Furina
  [
    w5("sunny-morning-sleep-in", "Sunny Morning Sleep-In", "Catalyst_SakuraFan", "5.4"),
    w5("silvershower-heartstrings", "Silvershower Heartstrings", "Bow_Arcdange", "5.4"),
  ],
  [
    w5("cashflow-supervision", "Cashflow Supervision", "Catalyst_Wheatley", "5.4"),
    w5("splendor-of-tranquil-waters", "Splendor of Tranquil Waters", "Sword_Regalis", "5.4"),
  ],
  // 5.5 · Varesa & Xianyun / Xilonen & Venti
  [
    w5("vivid-notions", "Vivid Notions", "Catalyst_VaresaTransformer", "5.5"),
    w5("crane-s-echoing-call", "Crane's Echoing Call", "Catalyst_MountainGale", "5.5"),
  ],
  [
    w5("peak-patrol-song", "Peak Patrol Song", "Sword_XochitlsTube", "5.5"),
    w5("elegy-for-the-end", "Elegy for the End", "Bow_Widsith", "5.5"),
  ],
  // 5.6 · Escoffier & Navia / Kinich & Raiden
  [
    w5("symphonist-of-scents", "Symphonist of Scents", "Pole_Trident", "5.6"),
    w5("verdict", "Verdict", "Claymore_GoldenVerdict", "5.6"),
  ],
  [
    w5("fang-of-the-mountain-king", "Fang of the Mountain King", "Claymore_EmeraldSword", "5.6"),
    w5("engulfing-lightning", "Engulfing Lightning", "Pole_Narukami", "5.6"),
  ],
  // 5.7 · Skirk & Shenhe / Emilie & Mavuika
  [
    w5("whitelake-frostfeather", "Whitelake Frostfeather", "Sword_Swanlake", "5.7"),
    w5("calamity-queller", "Calamity Queller", "Pole_Santika", "5.7"),
  ],
  [
    w5("lumidouce-elegy", "Lumidouce Elegy", "Pole_Muguet", "5.7"),
    w5("a-thousand-blazing-suns", "A Thousand Blazing Suns", "Claymore_RadianceSword", "5.7"),
  ],
  // 5.8 · Ineffa & Citlali / Mualani & Chasca
  [
    w5("fractured-halo", "Fractured Halo", "Pole_Perdix", "5.8"),
    w5("starcaller-s-watch", "Starcaller's Watch", "Catalyst_Figurines", "5.8"),
  ],
  [
    w5("surf-s-up", "Surf's Up", "Catalyst_MechaPufferfish", "5.8"),
    w5("astral-vulture-s-crimson-plumage", "Astral Vulture's Crimson Plumage", "Bow_Qoyllorsnova", "5.8"),
  ],
  // 6.0 · Lauma & Nahida / Flins & Yelan
  [
    w5("reliquary-of-truth", "Reliquary of Truth", "Catalyst_Sistrum", "6.0"),
    w5("a-thousand-floating-dreams", "A Thousand Floating Dreams", "Catalyst_Ayus", "6.0"),
  ],
  [
    w5("bloodsoaked-ruins", "Bloodsoaked Ruins", "Pole_TummaLyhty", "6.0"),
    w5("aqua-simulacra", "Aqua Simulacra", "Bow_Kirin", "6.0"),
  ],
  // 6.1 · Nefer & Furina / Arlecchino & Zhongli
  [
    w5("nightweaver-s-looking-glass", "Nightweaver's Looking Glass", "Catalyst_MenulisRing", "6.1"),
    w5("splendor-of-tranquil-waters", "Splendor of Tranquil Waters", "Sword_Regalis", "6.1"),
  ],
  [
    w5("crimson-moon-s-semblance", "Crimson Moon's Semblance", "Pole_BloodMoon", "6.1"),
    w5("vortex-vanquisher", "Vortex Vanquisher", "Pole_Kunwu", "6.1"),
  ],
  // 6.2 · Durin & Venti / Varesa & Xilonen
  [
    w5("azurelight", "Azurelight", "Sword_OuterSword", "6.2"),
    w5("elegy-for-the-end", "Elegy for the End", "Bow_Widsith", "6.2"),
  ],
  [
    w5("vivid-notions", "Vivid Notions", "Catalyst_VaresaTransformer", "6.2"),
    w5("peak-patrol-song", "Peak Patrol Song", "Sword_XochitlsTube", "6.2"),
  ],
  // 6.3 · Columbina & Ineffa / Zibai & Neuvillette
  [
    w5("nocturne-s-curtain-call", "Nocturne's Curtain Call", "Catalyst_Brisingamen", "6.3"),
    w5("fractured-halo", "Fractured Halo", "Pole_Perdix", "6.3"),
  ],
  [
    w5("lightbearing-moonshard", "Lightbearing Moonshard", "Sword_SilverwareSaw", "6.3"),
    w5("tome-of-the-eternal-flow", "Tome of the Eternal Flow", "Catalyst_Iudex", "6.3"),
  ],
  // 6.4 · Varka & Flins / Skirk & Escoffier
  [
    w5("gest-of-the-mighty-wolf", "Gest of the Mighty Wolf", "Claymore_EnsisAquilonis", "6.4"),
    w5("bloodsoaked-ruins", "Bloodsoaked Ruins", "Pole_TummaLyhty", "6.4"),
  ],
  [
    w5("whitelake-frostfeather", "Whitelake Frostfeather", "Sword_Swanlake", "6.4"),
    w5("symphonist-of-scents", "Symphonist of Scents", "Pole_Trident", "6.4"),
  ],
  // 6.5 · Linnea & Chasca / Lauma & Nefer
  [
    w5("the-daybreak-chronicles", "The Daybreak Chronicles", "Bow_Arianna", "6.5"),
    w5("astral-vulture-s-crimson-plumage", "Astral Vulture's Crimson Plumage", "Bow_Qoyllorsnova", "6.5"),
  ],
  [
    w5("reliquary-of-truth", "Reliquary of Truth", "Catalyst_Sistrum", "6.5"),
    w5("nightweaver-s-looking-glass", "Nightweaver's Looking Glass", "Catalyst_MenulisRing", "6.5"),
  ],
  // 6.6 · Nicole & Durin / Lohen & Mavuika
  [
    w5("angelos-heptades", "Angelos' Heptades", "Catalyst_FairyGarden", "6.6"),
    w5("azurelight", "Azurelight", "Sword_OuterSword", "6.6"),
  ],
  [
    w5("disaster-and-remorse", "Disaster and Remorse", "Pole_Carbine", "6.6"),
    w5("a-thousand-blazing-suns", "A Thousand Blazing Suns", "Claymore_RadianceSword", "6.6"),
  ],
  // 6.7 · Sandrone & Citlali / Raiden & Columbina
  [
    w5("a-teaspoon-of-transcendence", "A Teaspoon of Transcendence", "Claymore_CrystallineSword", "6.7"),
    w5("starcaller-s-watch", "Starcaller's Watch", "Catalyst_Figurines", "6.7"),
  ],
  [
    w5("engulfing-lightning", "Engulfing Lightning", "Pole_Narukami", "6.7"),
    w5("nocturne-s-curtain-call", "Nocturne's Curtain Call", "Catalyst_Brisingamen", "6.7"),
  ],
  // 7.0 · Odette & Arlecchino / Ineffa & Flins
  [
    w5("exaiphanes-blade", "Exaiphanes Blade", "Sword_WeaponQuestSnezhnaya", "7.0"),
    w5("crimson-moon-s-semblance", "Crimson Moon's Semblance", "Pole_BloodMoon", "7.0"),
  ],
  [
    w5("fractured-halo", "Fractured Halo", "Pole_Perdix", "7.0"),
    w5("bloodsoaked-ruins", "Bloodsoaked Ruins", "Pole_TummaLyhty", "7.0"),
  ],
];

/* 5★ weapons that show up in Chronicled Wish region pools */
const REGION_5_WEAPONS: WishItem[] = [
  w5("song-of-broken-pines", "Song of Broken Pines", "Claymore_Widsith", "1.5"),
  w5("primordial-jade-cutter", "Primordial Jade Cutter", "Sword_Morax", "1.3"),
  w5("summit-shaper", "Summit Shaper", "Sword_Kunwu", "1.2"),
  w5("memory-of-dust", "Memory of Dust", "Catalyst_Kunwu", "1.2"),
  w5("jadefall-s-splendor", "Jadefall's Splendor", "Catalyst_Morax", "3.6"),
  w5("kagura-s-verity", "Kagura's Verity", "Catalyst_Narukami", "2.5"),
  w5("everlasting-moonglow", "Everlasting Moonglow", "Catalyst_Kaleido", "2.1"),
  w5("redhorn-stonethresher", "Redhorn Stonethresher", "Claymore_Itadorimaru", "2.3"),
  w5("key-of-khaj-nisut", "Key of Khaj-Nisut", "Sword_Deshret", "3.1"),
  w5("hunter-s-path", "Hunter's Path", "Bow_Ayus", "3.0"),
];

const C4: [string, string, string, string][] = [
  ["amber", "Amber", "Ambor", "1.0"],
  ["kaeya", "Kaeya", "Kaeya", "1.0"],
  ["lisa", "Lisa", "Lisa", "1.0"],
  ["barbara", "Barbara", "Barbara", "1.0"],
  ["xiangling", "Xiangling", "Xiangling", "1.0"],
  ["fischl", "Fischl", "Fischl", "1.0"],
  ["noelle", "Noelle", "Noel", "1.0"],
  ["bennett", "Bennett", "Bennett", "1.0"],
  ["razor", "Razor", "Razor", "1.0"],
  ["sucrose", "Sucrose", "Sucrose", "1.0"],
  ["xingqiu", "Xingqiu", "Xingqiu", "1.0"],
  ["beidou", "Beidou", "Beidou", "1.0"],
  ["ningguang", "Ningguang", "Ningguang", "1.0"],
  ["chongyun", "Chongyun", "Chongyun", "1.0"],
  ["xinyan", "Xinyan", "Xinyan", "1.1"],
  ["rosaria", "Rosaria", "Rosaria", "1.4"],
  ["yanfei", "Yanfei", "Feiyan", "1.5"],
  ["sayu", "Sayu", "Sayu", "1.6"],
  ["kujou-sara", "Kujou Sara", "Sara", "2.1"],
  ["thoma", "Thoma", "Tohma", "2.2"],
  ["gorou", "Gorou", "Gorou", "2.3"],
  ["yun-jin", "Yun Jin", "Yunjin", "2.4"],
  ["kuki-shinobu", "Kuki Shinobu", "Shinobu", "2.7"],
  ["heizou", "Shikanoin Heizou", "Heizo", "2.8"],
  ["collei", "Collei", "Collei", "3.0"],
  ["dori", "Dori", "Dori", "3.0"],
  ["candace", "Candace", "Candace", "3.1"],
  ["layla", "Layla", "Layla", "3.2"],
  ["faruzan", "Faruzan", "Faruzan", "3.3"],
  ["yaoyao", "Yaoyao", "Yaoyao", "3.4"],
  ["mika", "Mika", "Mika", "3.5"],
  ["kaveh", "Kaveh", "Kaveh", "3.6"],
  ["kirara", "Kirara", "Momoka", "3.7"],
  ["lynette", "Lynette", "Linette", "4.0"],
  ["freminet", "Freminet", "Freminet", "4.0"],
  ["charlotte", "Charlotte", "Charlotte", "4.2"],
  ["chevreuse", "Chevreuse", "Chevreuse", "4.3"],
  ["gaming", "Gaming", "Gaming", "4.4"],
  ["sethos", "Sethos", "Sethos", "4.7"],
  ["kachina", "Kachina", "Kachina", "5.0"],
  ["ororon", "Ororon", "Olorun", "5.2"],
  ["lan-yan", "Lan Yan", "Lanyan", "5.3"],
  ["iansan", "Iansan", "Iansan", "5.5"],
  ["ifa", "Ifa", "Ifa", "5.6"],
  ["dahlia", "Dahlia", "Dahlia", "5.7"],
  ["aino", "Aino", "Aino", "6.0"],
  ["jahoda", "Jahoda", "Jahoda", "6.2"],
  ["illuga", "Illuga", "Illuga", "6.4"],
  ["prune", "Prune", "Prune", "6.6"],
  ["alyosha", "Alyosha", "Alyosha", "7.0"],
];

const FOUR_STAR_CHAR: WishItem[] = C4.map(([id, name, ui, patch]) => ({
  id,
  name,
  rarity: 4,
  kind: "Character",
  img: yattaIcon(ui),
  patch,
}));

const FOUR_STAR_WEAPON: WishItem[] = [
  { id: "sacrificial-sword", name: "Sacrificial Sword", rarity: 4, kind: "Weapon", img: weaponImg("sacrificial-sword"), patch: "1.0" },
  { id: "sacrificial-bow", name: "Sacrificial Bow", rarity: 4, kind: "Weapon", img: weaponImg("sacrificial-bow"), patch: "1.0" },
  { id: "sacrificial-fragments", name: "Sacrificial Fragments", rarity: 4, kind: "Weapon", img: weaponImg("sacrificial-fragments"), patch: "1.0" },
  { id: "sacrificial-greatsword", name: "Sacrificial Greatsword", rarity: 4, kind: "Weapon", img: weaponImg("sacrificial-greatsword"), patch: "1.0" },
  { id: "favonius-sword", name: "Favonius Sword", rarity: 4, kind: "Weapon", img: weaponImg("favonius-sword"), patch: "1.0" },
  { id: "favonius-warbow", name: "Favonius Warbow", rarity: 4, kind: "Weapon", img: weaponImg("favonius-warbow"), patch: "1.0" },
  { id: "favonius-codex", name: "Favonius Codex", rarity: 4, kind: "Weapon", img: weaponImg("favonius-codex"), patch: "1.0" },
  { id: "favonius-greatsword", name: "Favonius Greatsword", rarity: 4, kind: "Weapon", img: weaponImg("favonius-greatsword"), patch: "1.0" },
  { id: "favonius-lance", name: "Favonius Lance", rarity: 4, kind: "Weapon", img: weaponImg("favonius-lance"), patch: "1.0" },
  { id: "the-widsith", name: "The Widsith", rarity: 4, kind: "Weapon", img: weaponImg("the-widsith"), patch: "1.0" },
  { id: "the-flute", name: "The Flute", rarity: 4, kind: "Weapon", img: weaponImg("the-flute"), patch: "1.0" },
  { id: "the-bell", name: "The Bell", rarity: 4, kind: "Weapon", img: weaponImg("the-bell"), patch: "1.0" },
  { id: "the-stringless", name: "The Stringless", rarity: 4, kind: "Weapon", img: weaponImg("the-stringless"), patch: "1.0" },
  { id: "rust", name: "Rust", rarity: 4, kind: "Weapon", img: weaponImg("rust"), patch: "1.0" },
  { id: "rain-slasher", name: "Rain Slasher", rarity: 4, kind: "Weapon", img: weaponImg("rain-slasher"), patch: "1.0" },
  { id: "dragon-s-bane", name: "Dragon's Bane", rarity: 4, kind: "Weapon", img: weaponImg("dragon-s-bane"), patch: "1.0" },
  { id: "lion-s-roar", name: "Lion's Roar", rarity: 4, kind: "Weapon", img: weaponImg("lion-s-roar"), patch: "1.0" },
  { id: "eye-of-perception", name: "Eye of Perception", rarity: 4, kind: "Weapon", img: weaponImg("eye-of-perception"), patch: "1.0" },
];

const THREE_STAR: WishItem[] = [
  { id: "cool-steel", name: "Cool Steel", rarity: 3, kind: "Weapon", img: weaponImg("cool-steel"), patch: "1.0" },
  { id: "raven-bow", name: "Raven Bow", rarity: 3, kind: "Weapon", img: weaponImg("raven-bow"), patch: "1.0" },
  { id: "slingshot", name: "Slingshot", rarity: 3, kind: "Weapon", img: weaponImg("slingshot"), patch: "1.0" },
  { id: "magic-guide", name: "Magic Guide", rarity: 3, kind: "Weapon", img: weaponImg("magic-guide"), patch: "1.0" },
  { id: "ferrous-shadow", name: "Ferrous Shadow", rarity: 3, kind: "Weapon", img: weaponImg("ferrous-shadow"), patch: "1.0" },
  { id: "harbinger-dawn", name: "Harbinger of Dawn", rarity: 3, kind: "Weapon", img: weaponImg("harbinger-of-dawn"), patch: "1.0" },
  { id: "sharpshooter-oath", name: "Sharpshooter's Oath", rarity: 3, kind: "Weapon", img: weaponImg("sharpshooter-s-oath"), patch: "1.0" },
  { id: "skyrider-gs", name: "Skyrider Greatsword", rarity: 3, kind: "Weapon", img: weaponImg("skyrider-greatsword"), patch: "1.0" },
  { id: "debate-club", name: "Debate Club", rarity: 3, kind: "Weapon", img: weaponImg("debate-club"), patch: "1.0" },
];

/* ============ CHRONICLED WISH REGIONS ============ */

const CHRONICLE_REGIONS: Record<
  string,
  { label: string; chars: string[]; c4: string[]; weapons: string[] }
> = {
  mondstadt: {
    label: "Mondstadt",
    chars: ["venti", "albedo", "eula", "klee", "diluc", "jean", "mona", "qiqi"],
    c4: ["amber", "kaeya", "lisa", "barbara", "noelle", "bennett", "razor", "sucrose", "fischl", "rosaria", "sayu", "mika", "charlotte"],
    weapons: ["wolf-gravestone", "skyward-harp", "skyward-pride", "skyward-atlas", "skyward-blade", "aquila-favonia", "amos-bow", "song-of-broken-pines"],
  },
  liyue: {
    label: "Liyue",
    chars: ["zhongli", "ganyu", "xiao", "hu-tao", "shenhe", "yelan", "keqing", "baizhu", "xianyun"],
    c4: ["xiangling", "xingqiu", "beidou", "ningguang", "chongyun", "xinyan", "yanfei", "yun-jin", "yaoyao", "gaming", "lan-yan"],
    weapons: ["primordial-jade-spear", "staff-of-homa", "lost-prayer", "primordial-jade-cutter", "summit-shaper", "vortex-vanquisher", "memory-of-dust", "jadefall-s-splendor", "crane-s-echoing-call"],
  },
  inazuma: {
    label: "Inazuma",
    chars: ["ayaka", "yoimiya", "raiden", "kokomi", "itto", "yae-miko", "ayato", "kazuha"],
    c4: ["kujou-sara", "thoma", "gorou", "kuki-shinobu", "heizou", "sayu", "kirara"],
    weapons: ["engulfing-lightning", "mistsplitter", "kagura-s-verity", "haran", "thundering-pulse", "everlasting-moonglow", "redhorn-stonethresher"],
  },
  sumeru: {
    label: "Sumeru",
    chars: ["tighnari", "cyno", "nilou", "nahida", "wanderer", "alhaitham", "dehya"],
    c4: ["collei", "dori", "candace", "layla", "faruzan", "kaveh", "sethos"],
    weapons: ["a-thousand-floating-dreams", "key-of-khaj-nisut", "light-of-foliar", "staff-of-the-scarlet-sands", "hunter-s-path", "beacon-of-the-reed-sea", "tulaytullah"],
  },
  fontaine: {
    label: "Fontaine",
    chars: ["lyney", "neuvillette", "wriothesley", "furina", "navia", "arlecchino", "clorinde", "sigewinne", "emilie", "chiori"],
    c4: ["lynette", "freminet", "charlotte", "chevreuse"],
    weapons: ["splendor-of-tranquil-waters", "tome-of-the-eternal-flow", "verdict", "lumidouce-elegy", "absolution", "the-first-great-magic", "uraku-misugiri", "cashflow-supervision"],
  },
};

const CHRONICLE_REGION_KEYS = Object.keys(CHRONICLE_REGIONS);

/**
 * Which patches actually ran a Chronicled Wish, and which regions were on it.
 * Patches missing from this map had no chronicled banner at all.
 */
const CHRONICLE_PATCHES: Record<string, string[]> = {
  "4.5": ["mondstadt", "liyue"],
  "4.6": ["inazuma"],
  "5.3": ["liyue"],
  "5.6": ["sumeru"],
  "6.2": ["fontaine"],
};

const WEAPON_MAP5 = new Map(
  [...STANDARD_5_WEAPON, ...WEAPON_PAIRS.flat(), ...REGION_5_WEAPONS].map(
    (w) => [w.id, w]
  )
);

const WEAPON_MAP4 = new Map(FOUR_STAR_WEAPON.map((w) => [w.id, w]));

/* ============ PATCH FILTER ============ */

function filterByPatch<T extends WishItem>(arr: T[], patch: string): T[] {
  if (patch === "All") return arr;
  const filtered = arr.filter((i) => i.patch === patch);
  return filtered.length > 0 ? filtered : arr;
}

/** "1.5" <= "1.10" style version comparison (patch-version, e.g. "6.7"). */
function versionLe(a: string, b: string): boolean {
  const va = a.split(".").map(Number);
  const vb = b.split(".").map(Number);
  return va[0] < vb[0] || (va[0] === vb[0] && va[1] <= vb[1]);
}

/**
 * Everything released at or before `patch`. This is what a banner's off-rate
 * pool really is in Genshin: every character that existed by that version —
 * never characters from future patches.
 */
function byPatchAtMost<T extends WishItem>(arr: T[], patch: string): T[] {
  if (patch === "All") return arr;
  return arr.filter((i) => versionLe(i.patch, patch));
}

/* ============ PITY CONSTANTS ============ */

const FOUR_HARD = 10;
const FOUR_BASE = 0.075;

const CONFIG: Record<BannerType, { hard: number; soft: number; base: number }> = {
  character: { hard: 90, soft: 74, base: 0.006 },
  weapon: { hard: 80, soft: 63, base: 0.007 },
  chronicle: { hard: 90, soft: 73, base: 0.006 },
  standard: { hard: 90, soft: 74, base: 0.006 },
};

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function rateAt(pity: number, soft: number, hard: number, base: number): number {
  if (pity >= hard) return 1;
  if (pity >= soft) return base + 0.06 * (pity - soft + 1);
  return base;
}

const BANNER_LABELS: Record<BannerType, string> = {
  character: "Character Event",
  weapon: "Weapon Event",
  chronicle: "Chronicled Wish",
  standard: "Standard Wish",
};

type PityState = {
  p5: number;
  p4: number;
  rateOn?: boolean;
  fate?: number;
  fourGuaranteed?: boolean;
};

type Pools = {
  featured5: WishItem[];
  fourUp: WishItem[];
  fourWUp: WishItem[];
  fourWeapons: WishItem[];
  char4: WishItem[];
  std5: WishItem[];
  chroChars: WishItem[];
  chroC4: WishItem[];
  chroWeapons: WishItem[];
};

function pickFive(
  b: BannerType,
  st: PityState,
  featured: WishItem,
  pair: [WishItem, WishItem],
  epitomized: WishItem | null,
  pools: Pools,
  rateActive: boolean
): WishItem {
  if (b === "character") {
    if (rateActive) {
      // Dynamic RATE system: RATE ON → next 5★ is the limited character;
      // then it flips to RATE OFF (50/50) and back again after each 5★.
      const wantFeatured = st.rateOn === true || Math.random() < 0.5;
      const item = wantFeatured ? featured : pick(pools.std5);
      st.rateOn = st.rateOn === true ? false : true;
      return item;
    }
    return Math.random() < 0.5 ? featured : pick(pools.std5);
  }
  if (b === "weapon") {
    if (rateActive) {
      if ((epitomized && (st.fate ?? 0) >= 1) || st.rateOn === true) {
        // RATE ON (or a charged Epitomized Path): guaranteed the chosen weapon.
        const target = epitomized ?? pair[0];
        if (epitomized) st.fate = 0;
        st.rateOn = false;
        return target;
      }
      if (Math.random() < 0.75) {
        const picked = Math.random() < 0.5 ? pair[0] : pair[1];
        if (epitomized) {
          st.fate = picked.id !== epitomized.id ? 1 : 0;
        }
        st.rateOn = true;
        return picked;
      }
      st.rateOn = true;
      return pick(STANDARD_5_WEAPON);
    }
    if (epitomized && (st.fate ?? 0) >= 1) {
      st.fate = 0;
      return epitomized;
    }
    if (Math.random() < 0.75) {
      const picked = Math.random() < 0.5 ? pair[0] : pair[1];
      if (epitomized) {
        st.fate = picked.id !== epitomized.id ? 1 : 0;
      }
      return picked;
    }
    return pick(STANDARD_5_WEAPON);
  }
  if (rateActive) {
    // Standard: RATE ON → next 5★ is guaranteed a character, RATE OFF → 50/50.
    const wantChar = st.rateOn === true || Math.random() < 0.5;
    const item = wantChar ? pick(pools.std5) : pick(STANDARD_5_WEAPON);
    st.rateOn = st.rateOn === true ? false : true;
    return item;
  }
  return Math.random() < 0.5 ? pick(pools.std5) : pick(STANDARD_5_WEAPON);
}

function pickChronicle5(
  st: PityState,
  designated: WishItem | null,
  pools: Pools
): WishItem {
  const pool =
    designated?.kind === "Weapon" ? pools.chroWeapons : pools.chroChars;
  const target =
    designated && pool.some((p) => p.id === designated.id) ? designated : null;
  if (target && (st.fate ?? 0) >= 1) {
    st.fate = 0;
    return target;
  }
  if (target && Math.random() < 0.5) {
    st.fate = 0;
    return target;
  }
  const others = pool.filter((p) => p.id !== target?.id);
  const off = pick(others.length > 0 ? others : pool);
  if (target) st.fate = 1;
  return off;
}

/**
 * Weighted 4★ rolls matching the real banner odds.
 *
 * Character banner: 50% one of the 3 rate-up 4★ characters, otherwise the
 * non-featured share is 15% character / 85% weapon. An off-rate 4★ guarantees
 * the next 4★ is rate-up.
 *
 * Weapon banner: 75% one of the 5 featured 4★ weapons (20% each / 15% each),
 * 25% an off-rate 4★ split 92.5% character / 7.5% non-featured weapon; an
 * off-rate 4★ guarantees the next 4★ is a featured weapon.
 */
function pickFour(b: BannerType, st: PityState, pools: Pools): WishItem {
  if (b === "character") {
    if (st.fourGuaranteed || Math.random() < 0.5) {
      st.fourGuaranteed = false;
      return pick(pools.fourUp.length > 0 ? pools.fourUp : pools.char4);
    }
    st.fourGuaranteed = true;
    const featured = new Set(pools.fourUp.map((c) => c.id));
    const others = pools.char4.filter((c) => !featured.has(c.id));
    // Non-featured 4★ split per wiki: character banner is 15% character /
    // 85% weapon.
    return Math.random() < 0.15
      ? pick(others.length > 0 ? others : pools.char4)
      : pick(pools.fourWeapons.length > 0 ? pools.fourWeapons : FOUR_STAR_WEAPON);
  }
  if (b === "weapon") {
    if (st.fourGuaranteed || Math.random() < 0.75) {
      st.fourGuaranteed = false;
      return pick(pools.fourWUp.length > 0 ? pools.fourWUp : pools.fourWeapons);
    }
    st.fourGuaranteed = true;
    // Non-featured 4★ split per wiki: weapon banner is 92.5% character /
    // 7.5% weapon (off-rate weapons exclude the 5 featured ones).
    const featuredW = new Set(pools.fourWUp.map((w) => w.id));
    const offWeapons = pools.fourWeapons.filter((w) => !featuredW.has(w.id));
    return Math.random() < 0.925
      ? pick(pools.char4)
      : pick(offWeapons.length > 0 ? offWeapons : pools.fourWeapons);
  }
  if (b === "chronicle")
    return Math.random() < 0.5
      ? pick(pools.chroC4)
      : pick(pools.fourWeapons.length > 0 ? pools.fourWeapons : FOUR_STAR_WEAPON);
  return Math.random() < 0.5
    ? pick(pools.char4)
    : pick(pools.fourWeapons.length > 0 ? pools.fourWeapons : FOUR_STAR_WEAPON);
}

function pullOnce(
  b: BannerType,
  st: PityState,
  ratesOn: boolean,
  featured: WishItem,
  pair: [WishItem, WishItem],
  epitomized: WishItem | null,
  designated: WishItem | null,
  pools: Pools
): PullResult {
  const cfg = CONFIG[b];
  const roll = Math.random();
  let fiveStar = false;
  let item: WishItem;

  if (ratesOn) {
    const rate = rateAt(st.p5, cfg.soft, cfg.hard, cfg.base);
    if (st.p5 >= cfg.hard - 1 || roll < rate) {
      fiveStar = true;
      item =
        b === "chronicle"
          ? pickChronicle5(st, designated, pools)
          : pickFive(b, st, featured, pair, epitomized, pools, ratesOn);
      st.p5 = 0;
      st.p4 = 0;
    } else if (st.p4 >= FOUR_HARD - 1 || Math.random() < FOUR_BASE) {
      item = pickFour(b, st, pools);
      st.p4 = 0;
      st.p5 += 1;
    } else {
      item = pick(THREE_STAR);
      st.p5 += 1;
      st.p4 += 1;
    }
  } else {
    // Flat rates — pity, guarantees, Epitomized Path and Fate Points are off.
    if (Math.random() < cfg.base) {
      fiveStar = true;
      item =
        b === "chronicle"
          ? pickChronicle5(st, designated, pools)
          : pickFive(b, st, featured, pair, epitomized, pools, ratesOn);
    } else if (Math.random() < FOUR_BASE) {
      item = pickFour(b, st, pools);
    } else {
      item = pick(THREE_STAR);
    }
  }

  return { ...item, fiveStar, banner: b };
}

/* ============ SCROLL ROW (snap + prev/next) ============ */

function ScrollRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const scrollBy = (dir: -1 | 1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * 260, behavior: "smooth" });
  };

  return (
    <div className="relative group/row">
      <div
        ref={ref}
        className={`genshin-scroll flex gap-3 md:gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-px-2 [scrollbar-width:thin] [scrollbar-color:var(--genshin-accent)_transparent] ${className ?? ""}`}
      >
        {children}
      </div>
      {canPrev && (
        <button
          onClick={() => scrollBy(-1)}
          aria-label="Scroll left"
          className="absolute left-1 top-1/2 -translate-y-1/2 z-10 w-9 h-9 flex items-center justify-center rounded-full border border-genshin-border bg-theme-bg/85 backdrop-blur-md text-theme-text-secondary hover:text-genshin-accent hover:border-genshin-accent transition cursor-pointer shadow-lg"
        >
          ‹
        </button>
      )}
      {canNext && (
        <button
          onClick={() => scrollBy(1)}
          aria-label="Scroll right"
          className="absolute right-1 top-1/2 -translate-y-1/2 z-10 w-9 h-9 flex items-center justify-center rounded-full border border-genshin-border bg-theme-bg/85 backdrop-blur-md text-theme-text-secondary hover:text-genshin-accent hover:border-genshin-accent transition cursor-pointer shadow-lg"
        >
          ›
        </button>
      )}
    </div>
  );
}

/* ============ SIMULATOR ============ */

export default function WishSimulator() {
  const { t } = useLanguage();
  const [banner, setBanner] = useState<BannerType>("character");

  const [patch, setPatch] = useState<string>("All");
  const [ratesOn, setRatesOn] = useState(true);
  // Dynamic RATE state: ON = next 5★ on the character banner is the limited
  // featured character; it alternates ON → OFF → ON after every 5★ obtained.
  const [rateOn, setRateOn] = useState(true);

  const [live, setLive] = useState<LivePayload | null>(null);

  useEffect(() => {
    let active = true;
    fetchWishLive().then((d) => {
      if (active && d) setLive(d);
    });
    return () => {
      active = false;
    };
  }, []);

  const [featuredChar, setFeaturedChar] = useState<WishItem>(FEATURED_5[0]);
  const [pairIndex, setPairIndex] = useState(0);
  const [epitomized, setEpitomized] = useState<WishItem | null>(null);

  // chronicle
  const [chronicleRegion, setChronicleRegion] = useState<string>("mondstadt");
  const [designated, setDesignated] = useState<WishItem | null>(null);
  const [chroPity5, setChroPity5] = useState(0);
  const [chroPity4, setChroPity4] = useState(0);
  const [chronicleFate, setChronicleFate] = useState(0);
  const [forceChronicle, setForceChronicle] = useState(false);

  // character banner
  const [charPity5, setCharPity5] = useState(0);
  const [charPity4, setCharPity4] = useState(0);
  const [charFourGuaranteed, setCharFourGuaranteed] = useState(false);
  // weapon banner
  const [weapPity5, setWeapPity5] = useState(0);
  const [weapPity4, setWeapPity4] = useState(0);
  const [fatePoints, setFatePoints] = useState(0);
  const [weapFourGuaranteed, setWeapFourGuaranteed] = useState(false);
  // standard banner
  const [stdPity5, setStdPity5] = useState(0);
  const [stdPity4, setStdPity4] = useState(0);

  // roll session state
  const [history, setHistory] = useState<PullResult[]>([]);
  const [fiveStars, setFiveStars] = useState<PullResult[]>([]);
  const [rolling, setRolling] = useState(false);
  const [fiveCount, setFiveCount] = useState(0);
  const [fourCount, setFourCount] = useState(0);
  const [threeCount, setThreeCount] = useState(0);

  const bannerLabels: Record<BannerType, string> = {
    character: t("wishes.charBanner"),
    weapon: t("wishes.weaponBanner"),
    standard: t("wishes.standardBanner"),
    chronicle: t("wishes.chronicleBanner"),
  };

  const knownCharNames = useMemo(() => {
    const s = new Set<string>();
    for (const c of [...FEATURED_5, ...STANDARD_5_CHAR, ...FOUR_STAR_CHAR]) {
      s.add(kebab(c.name));
    }
    return s;
  }, []);

  // Matches a live roster name against the curated roster even when the live
  // data uses full names ("Kaedehara Kazuha") and the curated entry uses the
  // short name ("Kazuha"). Last-segment match catches family-name prefixes.
  const isKnownChar = (name: string): boolean => {
    const k = kebab(name);
    if (knownCharNames.has(k)) return true;
    const last = k.split("-").pop();
    return Boolean(last && knownCharNames.has(last));
  };

  // Auto-extend the curated roster with any characters the live lunaris data
  // knows about that we haven't listed yet (new patch drops just appear here).
  // Collab/special-rarity characters (Aloy, `_SP` quality) are excluded — they
  // are real characters but can never be pulled from a banner.
  const featured5List = useMemo<WishItem[]>(() => {
    if (!live) return FEATURED_5;
    const added: WishItem[] = live.characters
      .filter(
        (ch) =>
          ch.rarity === 5 &&
          !ch.special &&
          !NON_WISHABLE_IDS.has(ch.id) &&
          !isKnownChar(ch.name)
      )
      .map((ch) => ({
        id: ch.id,
        name: ch.name,
        rarity: 5,
        kind: "Character",
        img: ch.portrait,
        patch: live.patch,
      }));
    return [...FEATURED_5, ...added];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, knownCharNames]);

  const char4List = useMemo<WishItem[]>(() => {
    if (!live) return FOUR_STAR_CHAR;
    const added: WishItem[] = live.characters
      .filter(
        (ch) =>
          ch.rarity === 4 &&
          !ch.special &&
          !NON_WISHABLE_IDS.has(ch.id) &&
          !isKnownChar(ch.name)
      )
      .map((ch) => ({
        id: ch.id,
        name: ch.name,
        rarity: 4,
        kind: "Character",
        img: ch.icon,
        patch: live.patch,
      }));
    return [...FOUR_STAR_CHAR, ...added];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, knownCharNames]);

  const patches = useMemo(
    () => Object.keys(BANNER_HISTORY).sort(sortVersions),
    []
  );
  const latestPatch = patches[patches.length - 1] ?? "6.7";

  const pools = useMemo<Pools>(
    () => {
      const region = CHRONICLE_REGIONS[chronicleRegion];
      const map5 = new Map(
        [...featured5List, ...STANDARD_5_CHAR].map((c) => [c.id, c])
      );
      const map4 = new Map(char4List.map((c) => [c.id, c]));
      const featuredByPatch =
        patch === "All"
          ? featured5List
          : (BANNER_HISTORY[patch] ?? [])
              .map((id) => map5.get(id))
              .filter((c): c is WishItem => Boolean(c));
      // The 3 rate-up 4★ characters of the selected patch. On "All" they follow
      // the currently selected featured 5★'s patch so the rate-up lineup always
      // matches the banner era being simulated (falls back to the newest patch).
      const fourUp = (patch === "All"
        ? (BANNER_4_HISTORY[featuredChar.patch] ??
          BANNER_4_HISTORY[live?.patch ?? latestPatch] ??
          BANNER_4_HISTORY[latestPatch] ??
          [])
        : (BANNER_4_HISTORY[patch] ?? [])
      )
        .map((id) => map4.get(id))
        .filter((c): c is WishItem => Boolean(c));
      // The 5 rate-up 4★ weapons of the selected patch for the weapon banner.
      // On "All" they follow the currently selected weapon pair's patch so the
      // lineup matches the epitome era being simulated.
      const fourWUp = (patch === "All"
        ? (BANNER_4W_HISTORY[(WEAPON_PAIRS[pairIndex] ?? WEAPON_PAIRS[0])[0].patch] ??
          BANNER_4W_HISTORY[live?.patch ?? latestPatch] ??
          BANNER_4W_HISTORY[latestPatch] ??
          [])
        : (BANNER_4W_HISTORY[patch] ?? [])
      )
        .map((id) => WEAPON_MAP4.get(id))
        .filter((w): w is WishItem => Boolean(w));
      return {
        featured5:
          featuredByPatch.length > 0
            ? featuredByPatch
            : filterByPatch(featured5List, patch),
        fourUp,
        fourWUp,
        fourWeapons: byPatchAtMost(FOUR_STAR_WEAPON, patch),
        char4: byPatchAtMost(char4List, patch),
        std5: byPatchAtMost(STANDARD_5_CHAR, patch),
        chroChars: region.chars
          .map((s) => map5.get(s))
          .filter((c): c is WishItem => Boolean(c)),
        chroC4: region.c4
          .map((s) => map4.get(s))
          .filter((c): c is WishItem => Boolean(c)),
        chroWeapons: region.weapons
          .map((s) => WEAPON_MAP5.get(s))
          .filter((w): w is WishItem => Boolean(w)),
      };
    },
    [patch, chronicleRegion, featured5List, char4List, live, latestPatch, featuredChar, pairIndex]
  );

  // Keep the selected featured 5★ pointing at an item that actually exists in
  // the current patch's featured pool. Adjusted during render (the "adjusting
  // state when props change" pattern) instead of syncing in an effect.
  const featuredPoolKey = pools.featured5.map((c) => c.id).join("|");
  const [prevFeaturedPoolKey, setPrevFeaturedPoolKey] =
    useState(featuredPoolKey);
  if (featuredPoolKey !== prevFeaturedPoolKey) {
    setPrevFeaturedPoolKey(featuredPoolKey);
    if (!pools.featured5.some((c) => c.id === featuredChar.id)) {
      setFeaturedChar(pools.featured5[0] ?? FEATURED_5[0]);
    }
  }

  // Keep the chronicle "designated" pick valid whenever the region's pool
  // changes, and auto-select the first character when nothing is designated.
  const chroniclePoolKey = `${chronicleRegion}|${pools.chroChars
    .map((c) => c.id)
    .join(",")}|${pools.chroWeapons.map((w) => w.id).join(",")}`;
  const [prevChronicleKey, setPrevChronicleKey] = useState(chroniclePoolKey);
  const designatedInvalid =
    designated !== null &&
    (designated.kind === "Character"
      ? !pools.chroChars.some((c) => c.id === designated.id)
      : !pools.chroWeapons.some((w) => w.id === designated.id));

  if (
    chroniclePoolKey !== prevChronicleKey ||
    designated === null ||
    designatedInvalid
  ) {
    setPrevChronicleKey(chroniclePoolKey);
    if (designated === null || designatedInvalid) {
      setChronicleFate(0);
      setDesignated(
        designated === null
          ? pools.chroChars[0] ?? null
          : designated.kind === "Weapon"
          ? pools.chroWeapons[0] ?? null
          : pools.chroChars[0] ?? null
      );
    }
  }

  // Weapon-banner rotations for the selected patch. A pair belongs to a patch
  // when its first weapon debuted there; patches without banner data fall back
  // to the full rotation so the weapon tab is never empty.
  const weaponPairs = useMemo(() => {
    if (patch === "All") return WEAPON_PAIRS;
    const filtered = WEAPON_PAIRS.filter((p) => p[0].patch === patch);
    return filtered.length > 0 ? filtered : WEAPON_PAIRS;
  }, [patch]);

  // Which chronicle regions existed for the selected patch (all of them on
  // "All"). A chronicle tab with no regions for the patch is hidden unless the
  // user forces it on (optional mode) — then it is not tied to the patch and
  // every region is available.
  const chronicleRegionsForPatch = useMemo(() => {
    if (patch === "All") return CHRONICLE_REGION_KEYS;
    const natural = CHRONICLE_PATCHES[patch] ?? [];
    if (natural.length > 0) return natural;
    return forceChronicle ? CHRONICLE_REGION_KEYS : [];
  }, [patch, forceChronicle]);
  const chronicleAvailable = chronicleRegionsForPatch.length > 0;

  // Reset the weapon rotation when the patch filter changes so the pair index
  // and epitomized pick always point at a rotation that belongs to the patch.
  const changePatch = (p: string) => {
    setPatch(p);
    setCharFourGuaranteed(false);
    setWeapFourGuaranteed(false);
    setPairIndex(0);
    setEpitomized(null);
    setFatePoints(0);
    const natural =
      p === "All" ? CHRONICLE_REGION_KEYS : (CHRONICLE_PATCHES[p] ?? []);
    const regions =
      natural.length > 0 ? natural : forceChronicle ? CHRONICLE_REGION_KEYS : [];
    if (regions.length > 0 && !regions.includes(chronicleRegion)) {
      setChronicleRegion(regions[0]);
    }
    if (banner === "chronicle" && regions.length === 0) {
      setBanner("character");
    }
  };

  const currentPair = weaponPairs[pairIndex] ?? weaponPairs[0];
  const pity5 =
    banner === "character"
      ? charPity5
      : banner === "weapon"
      ? weapPity5
      : banner === "chronicle"
      ? chroPity5
      : stdPity5;
  const pity4 =
    banner === "character"
      ? charPity4
      : banner === "weapon"
      ? weapPity4
      : banner === "chronicle"
      ? chroPity4
      : stdPity4;
  const hard5 = CONFIG[banner].hard;
  const soft5 = CONFIG[banner].soft;
  const base5 = CONFIG[banner].base;
  const rate5 = ratesOn ? rateAt(pity5, soft5, hard5, base5) : base5;

  const doPull = (count: 1 | 10) => {
    setRolling(true);
    const st: PityState =
      banner === "character"
        ? { p5: charPity5, p4: charPity4, rateOn, fate: 0, fourGuaranteed: charFourGuaranteed }
        : banner === "weapon"
        ? { p5: weapPity5, p4: weapPity4, rateOn, fate: fatePoints, fourGuaranteed: weapFourGuaranteed }
        : banner === "chronicle"
        ? { p5: chroPity5, p4: chroPity4, fate: chronicleFate }
        : { p5: stdPity5, p4: stdPity4, rateOn };

    const results: PullResult[] = [];
    let f5 = 0;
    let f4 = 0;
    let f3 = 0;

    for (let i = 0; i < count; i++) {
      const r = pullOnce(
        banner,
        st,
        ratesOn,
        featuredChar,
        currentPair,
        epitomized,
        designated,
        pools
      );
      results.push(r);
      if (r.rarity === 5) f5++;
      else if (r.rarity === 4) f4++;
      else f3++;
    }

    if (banner === "character") {
      setCharPity5(st.p5);
      setCharPity4(st.p4);
      setRateOn(st.rateOn ?? true);
      setCharFourGuaranteed(st.fourGuaranteed ?? false);
    } else if (banner === "weapon") {
      setWeapPity5(st.p5);
      setWeapPity4(st.p4);
      setRateOn(st.rateOn ?? true);
      setFatePoints(st.fate ?? 0);
      setWeapFourGuaranteed(st.fourGuaranteed ?? false);
    } else if (banner === "chronicle") {
      setChroPity5(st.p5);
      setChroPity4(st.p4);
      setChronicleFate(st.fate ?? 0);
    } else {
      setStdPity5(st.p5);
      setStdPity4(st.p4);
      setRateOn(st.rateOn ?? true);
    }

    setFiveCount((n) => n + f5);
    setFourCount((n) => n + f4);
    setThreeCount((n) => n + f3);
    setHistory((h) => [...results.reverse(), ...h].slice(0, 80));
    setTimeout(() => setRolling(false), 150);
  };

  const reset = () => {
    setCharPity5(0); setCharPity4(0); setRateOn(true); setCharFourGuaranteed(false);
    setWeapPity5(0); setWeapPity4(0); setFatePoints(0); setWeapFourGuaranteed(false);
    setChroPity5(0); setChroPity4(0); setChronicleFate(0);
    setStdPity5(0); setStdPity4(0);
    setHistory([]);
    setFiveCount(0); setFourCount(0); setThreeCount(0);
  };

  const switchBanner = (b: BannerType) => {
    setBanner(b);
    setHistory([]);
    setCharFourGuaranteed(false);
    setWeapFourGuaranteed(false);
  };

  const setRegion = (r: string) => {
    setChronicleRegion(r);
    setDesignated(null);
    setChronicleFate(0);
  };

  const cardLabel =
    banner === "character"
      ? `5★ · ${featuredChar.name}`
      : banner === "weapon"
      ? `${currentPair[0].name} / ${currentPair[1].name}`
      : banner === "chronicle"
      ? designated
        ? `${designated.name}`
        : "PICK A 5★"
      : "PERMANENT";

  return (
    <main className="relative min-h-[100dvh] overflow-x-clip pt-24 sm:pt-28 md:pt-32 pb-20">
      {/* BIG BACKGROUND TEXT */}
      <div className="absolute inset-x-0 top-0 z-[6] flex items-center justify-center pointer-events-none pt-16 md:pt-20">
        <div className="text-[24vw] md:text-[16vw] font-heading font-bold tracking-widest opacity-[0.07] animate-float select-none text-genshin-accent">
          WISHES
        </div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto w-full min-w-0 px-3.5 sm:px-6 md:px-10 lg:px-14">
        <header className="animate-fade-up mb-8">
          <p className="flex items-center gap-3 text-[11px] md:text-xs tracking-[0.35em] uppercase text-theme-text-muted mb-4">
            <span className="w-8 h-px bg-theme-border-hover" />
            Gacha Simulator · Genshin Impact
            {live && (
              <>
                <span className="w-1 h-1 rotate-45 bg-genshin-gold inline-block" />
                <span className="text-genshin-accent">Live v{live.patch}</span>
              </>
            )}
          </p>
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold tracking-wide font-heading text-shimmer">
            {t("wishes.title")}
          </h1>
          <p className="mt-4 max-w-xl text-theme-text-secondary leading-relaxed text-sm md:text-base">
            {t("wishes.desc")}
          </p>
        </header>

        {/* ===== BANNER TYPE TABS + PATCH FILTER + RATE TOGGLE ===== */}
        <div className="animate-fade-up flex flex-wrap items-center gap-2 mb-8">
          {(Object.keys(bannerLabels) as BannerType[]).map((b) =>
            b === "chronicle" && !chronicleAvailable ? null : (
              <button
                key={b}
                onClick={() => switchBanner(b)}
                className={`relative flex items-center gap-2 px-5 py-2.5 text-xs md:text-sm tracking-[0.2em] uppercase border transition-all duration-300 cursor-pointer ${
                  banner === b
                    ? "border-genshin-accent bg-genshin-accent/10 text-genshin-accent font-bold"
                    : "border-theme-border text-theme-text-secondary opacity-70 hover:opacity-100 hover:border-theme-border-hover hover:text-theme-text"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    banner === b ? "bg-genshin-accent" : "bg-theme-border"
                  }`}
                />
                {bannerLabels[b]}
              </button>
            )
          )}

          {!chronicleAvailable && (
            <button
              onClick={() => {
                setForceChronicle(true);
                setBanner("chronicle");
              }}
              title="No Chronicled Wish ran during this patch — show it anyway"
              className="px-5 py-2.5 text-xs md:text-sm tracking-[0.2em] uppercase border border-dashed border-theme-border text-theme-text-muted hover:border-genshin-accent hover:text-genshin-accent transition-all duration-300 cursor-pointer"
            >
              + Chronicled (optional)
            </button>
          )}

          <div className="flex-1" />

          <Dropdown
            label="Patch"
            options={[
              { value: "All", label: "All" },
              ...patches.map((p) => ({ value: p, label: p })),
            ]}
            value={patch}
            onChange={changePatch}
          />

          <button
            onClick={() => {
              if (!ratesOn) setRateOn(true);
              setRatesOn((r) => !r);
            }}
            title={
              !ratesOn
                ? "RATE system disabled — flat rates. Click to enable (starts RATE ON: next 5★ guaranteed)."
                : rateOn
                ? "RATE ON — next 5★ is guaranteed the featured/designated item; it flips to RATE OFF afterwards. Click to disable."
                : "RATE OFF — next 5★ is a normal odds roll; it flips back to RATE ON afterwards. Click to disable."
            }
            className={`px-5 py-2.5 text-xs md:text-sm tracking-[0.2em] uppercase border transition-all duration-300 cursor-pointer ${
              !ratesOn
                ? "border-theme-border text-theme-text-secondary hover:border-theme-border-hover hover:text-theme-text"
                : !rateOn
                ? "border-genshin-accent/60 text-genshin-accent/80 bg-genshin-accent-soft/40"
                : "border-genshin-accent text-genshin-accent bg-genshin-accent-soft"
            }`}
          >
            RATE: {!ratesOn ? "OFF" : banner === "chronicle" ? "ON" : rateOn ? "ON" : "OFF"}
          </button>
        </div>

        {/* ===== BANNER CONFIGURATION ===== */}
        {banner === "character" && (
          <section className="animate-fade-up mb-8">
            <div className="flex items-center gap-4 mb-4">
              <h2 className="text-sm md:text-base tracking-[0.25em] uppercase text-theme-text-secondary">
                Choose Featured 5★ {patch !== "All" && <span className="text-genshin-accent">· {patch}</span>}
              </h2>
              <div className="h-px flex-1 bg-theme-border" />
              <span className="text-xs tracking-widest text-theme-text-muted">
                {pools.featured5.length} AVAILABLE
              </span>
            </div>
            <ScrollRow>
              {pools.featured5.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setFeaturedChar(c)}
                  className={`relative shrink-0 w-24 md:w-28 snap-start text-left group transition-all duration-300 cursor-pointer ${
                    featuredChar.id === c.id ? "opacity-100" : "opacity-50 hover:opacity-90"
                  }`}
                >
                  <div className={`relative overflow-hidden border-2 aspect-[3/4] bg-theme-bg-secondary img-shimmer transition-colors ${
                    featuredChar.id === c.id ? "border-genshin-accent shadow-lg shadow-genshin-gold/20" : "border-theme-border"
                  }`}>
                    <img src={c.img} alt={c.name} loading="lazy" className="w-full h-full object-cover" />
                    {featuredChar.id === c.id && (
                      <span className="absolute top-2 left-2 text-[9px] tracking-widest px-1.5 py-0.5 bg-genshin-accent text-theme-bg font-bold">5★</span>
                    )}
                    <span className="absolute top-2 right-2 text-[9px] tracking-widest px-1 py-0.5 bg-black/60 text-theme-text-muted">{c.patch}</span>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent pt-4 px-1 pb-1">
                      <p className="text-[10px] font-semibold text-theme-text truncate text-center">{c.name}</p>
                    </div>
                  </div>
                </button>
              ))}
            </ScrollRow>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[10px] tracking-[0.25em] uppercase text-genshin-accent">
                Rate-Up 4★ ({pools.fourUp.length}) — 50% of 4★ rolls{charFourGuaranteed ? " · NEXT 4★ GUARANTEED RATE-UP" : ""}:
              </span>
              {pools.fourUp.map((c) => (
                <span
                  key={c.id}
                  className="flex items-center gap-2 border border-genshin-accent bg-genshin-accent-soft/40 px-2 py-1 text-[10px] text-genshin-accent"
                >
                  <img src={c.img} alt={c.name} loading="lazy" onError={onImgError} className="w-5 h-5 object-cover rounded-full" />
                  {c.name}
                </span>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-[10px] tracking-[0.25em] uppercase text-theme-text-muted">
                4★ Pool ({pools.char4.length}){patch !== "All" ? " · released by " + patch : ""}:
              </span>
              {pools.char4.map((c) => (
                <span
                  key={c.id}
                  className="flex items-center gap-2 border border-theme-border bg-theme-bg/60 px-2 py-1 text-[10px] text-theme-text-secondary"
                >
                  <img src={c.img} alt={c.name} loading="lazy" onError={onImgError} className="w-5 h-5 object-cover rounded-full" />
                  {c.name}
                </span>
              ))}
            </div>
          </section>
        )}

        {banner === "weapon" && (
          <section className="animate-fade-up mb-8">
            <div className="flex items-center gap-4 mb-4">
              <h2 className="text-sm md:text-base tracking-[0.25em] uppercase text-theme-text-secondary">
                Weapon Banner Rotation · {weaponPairs.length} Epitomes {patch !== "All" && <span className="text-genshin-accent">· {patch}</span>}
              </h2>
              <div className="h-px flex-1 bg-theme-border" />
            </div>

            {/* Rotation selector */}
            <ScrollRow className="mb-4">
              {weaponPairs.map((pair, i) => (
                <button
                  key={`${pair[0].id}-${pair[1].id}`}
                  onClick={() => {
                    setPairIndex(i);
                    setFatePoints(0);
                  }}
                  className={`relative shrink-0 snap-start flex gap-2 border p-2 transition-all duration-300 cursor-pointer ${
                    pairIndex === i
                      ? "border-genshin-accent bg-genshin-accent/10 opacity-100"
                      : "border-theme-border opacity-60 hover:opacity-90"
                  }`}
                >
                  {pair.map((w) => (
                    <div key={w.id} className="w-14 h-14 overflow-hidden bg-theme-bg-secondary">
                      <img src={w.img} alt={w.name} loading="lazy" onError={onImgError} className="w-full h-full object-cover" />
                    </div>
                  ))}
                  {pairIndex === i && (
                    <span className="absolute -bottom-px left-0 right-0 h-0.5 bg-genshin-accent" />
                  )}
                </button>
              ))}
            </ScrollRow>

            <p className="text-[10px] tracking-[0.25em] uppercase text-theme-text-muted mb-4">
              4★ odds: 75% rate-up weapon · 25% off-rate 4★ (92.5% character / 7.5% weapon)
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[10px] tracking-[0.25em] uppercase text-genshin-accent">
                Rate-Up 4★ ({pools.fourWUp.length}) — 75% of 4★ rolls · 15% each{weapFourGuaranteed ? " · NEXT 4★ GUARANTEED RATE-UP" : ""}:
              </span>
              {pools.fourWUp.map((w) => (
                <span
                  key={w.id}
                  className="flex items-center gap-2 border border-genshin-accent bg-genshin-accent-soft/40 px-2 py-1 text-[10px] text-genshin-accent"
                >
                  <img src={w.img} alt={w.name} loading="lazy" onError={onImgError} className="w-5 h-5 object-cover rounded-full" />
                  {w.name}
                </span>
              ))}
            </div>
            <div className="mt-2 mb-4 flex flex-wrap items-center gap-2">
              <span className="text-[10px] tracking-[0.25em] uppercase text-theme-text-muted">
                4★ Weapon Pool ({pools.fourWeapons.length}){patch !== "All" ? " · released by " + patch : ""}:
              </span>
              {pools.fourWeapons.map((w) => (
                <span
                  key={w.id}
                  className="flex items-center gap-2 border border-theme-border bg-theme-bg/60 px-2 py-1 text-[10px] text-theme-text-secondary"
                >
                  <img src={w.img} alt={w.name} loading="lazy" onError={onImgError} className="w-5 h-5 object-cover rounded-full" />
                  {w.name}
                </span>
              ))}
            </div>

            {/* Epitomized Path */}
            <div className="genshin-frame flex flex-wrap items-center gap-4 bg-theme-card/60 backdrop-blur-sm p-4">
              <span className="text-[10px] tracking-[0.25em] uppercase text-theme-text-muted">
                Epitomized Path
              </span>
              {currentPair.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    setEpitomized(w);
                    setFatePoints(0);
                  }}
                  disabled={!ratesOn}
                  className={`flex items-center gap-2 px-3 py-2 border transition-all duration-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                    epitomized?.id === w.id
                      ? "border-genshin-accent bg-genshin-accent-soft"
                      : "border-theme-border hover:border-theme-border-hover"
                  }`}
                >
                  <span className="w-8 h-8 overflow-hidden bg-theme-bg-secondary">
                    <img src={w.img} alt={w.name} onError={onImgError} className="w-full h-full object-cover" />
                  </span>
                  <span className="text-xs tracking-wider">{w.name}</span>
                  {epitomized?.id === w.id && <span className="text-genshin-accent text-xs">✓</span>}
                </button>
              ))}
              <div className="ml-auto flex items-center gap-2 text-[11px] tracking-widest uppercase">
                <span className="text-theme-text-muted">Fate Points:</span>
                <span className="text-genshin-accent font-bold">{epitomized ? fatePoints : "—"} / 2</span>
              </div>
            </div>
          </section>
        )}

        {banner === "chronicle" && (
          <section className="animate-fade-up mb-8 space-y-6">
            <div className="flex flex-wrap items-center gap-4">
              <h2 className="text-sm md:text-base tracking-[0.25em] uppercase text-theme-text-secondary">
                Chronicled Wish · Region
              </h2>
              <Dropdown
                label="Region"
                options={chronicleRegionsForPatch.map((k) => ({
                  value: k,
                  label: CHRONICLE_REGIONS[k].label,
                }))}
                value={chronicleRegion}
                onChange={setRegion}
              />
              <span className="text-[11px] tracking-widest text-theme-text-muted uppercase">
                {pools.chroChars.length} five-stars · {pools.chroWeapons.length} weapons · fate resets per event
              </span>
            </div>

            <div>
              <p className="text-[10px] tracking-[0.3em] uppercase text-theme-text-muted mb-3">
                Designate a 5★ · {designated?.kind === "Weapon" ? "or choose a character" : "characters"}
              </p>
              <ScrollRow>
                {pools.chroChars.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setDesignated(c);
                      setChronicleFate(0);
                    }}
                    className={`relative shrink-0 w-20 md:w-24 snap-start text-left transition-all duration-300 cursor-pointer ${
                      designated?.id === c.id && designated.kind === "Character"
                        ? "opacity-100"
                        : "opacity-50 hover:opacity-90"
                    }`}
                  >
                    <div className={`relative overflow-hidden border-2 aspect-[3/4] bg-theme-bg-secondary img-shimmer transition-colors ${
                      designated?.id === c.id && designated.kind === "Character"
                        ? "border-genshin-accent shadow-lg shadow-genshin-gold/20"
                        : "border-theme-border"
                    }`}>
                    <img src={c.img} alt={c.name} loading="lazy" onError={onImgError} className="w-full h-full object-cover" />
                      {designated?.id === c.id && designated.kind === "Character" && (
                        <span className="absolute top-1.5 left-1.5 text-[8px] tracking-widest px-1.5 py-0.5 bg-genshin-accent text-theme-bg font-bold">DESIGNATED</span>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent pt-4 px-1 pb-1">
                        <p className="text-[9px] font-semibold text-theme-text truncate text-center">{c.name}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </ScrollRow>
            </div>

            <div>
              <p className="text-[10px] tracking-[0.3em] uppercase text-theme-text-muted mb-3">
                …or designate a 5★ weapon
              </p>
              <ScrollRow>
                {pools.chroWeapons.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => {
                      setDesignated(w);
                      setChronicleFate(0);
                    }}
                    className={`shrink-0 snap-start border p-2 transition-all duration-300 cursor-pointer ${
                      designated?.id === w.id && designated.kind === "Weapon"
                        ? "border-genshin-accent opacity-100 bg-genshin-accent-soft/30"
                        : "border-theme-border opacity-60 hover:opacity-90"
                    }`}
                  >
                    <div className="w-16 h-16 flex items-center justify-center overflow-hidden bg-theme-bg-secondary">
                      <img src={w.img} alt={w.name} loading="lazy" onError={onImgError} className="w-full h-full object-cover" />
                    </div>
                    <p className="mt-1.5 text-[9px] font-semibold text-theme-text truncate max-w-[72px] text-center">
                      {w.name}
                    </p>
                  </button>
                ))}
              </ScrollRow>
            </div>

            <div className="genshin-frame flex flex-wrap items-center gap-x-6 gap-y-3 bg-theme-card/60 backdrop-blur-sm p-4 text-[11px] tracking-widest uppercase">
              <span className="text-theme-text-muted">Designated item:</span>
              <span className="text-genshin-accent font-bold">
                {designated ? `${designated.name} (${designated.kind})` : "— none —"}
              </span>
              <span className="text-theme-text-muted">Fate points:</span>
              <span className="text-genshin-accent font-bold">{chronicleFate} / 1</span>
              <span className="text-theme-text-muted">5★ on-pool:</span>
              <span className="text-genshin-accent font-bold">
                {designated ? "50%" : "—"}
              </span>
            </div>
          </section>
        )}

        {banner === "standard" && (
          <section className="animate-fade-up mb-8 border border-theme-border bg-theme-card/60 backdrop-blur-sm p-4">
            <p className="text-[10px] tracking-[0.25em] uppercase text-theme-text-muted mb-2">
              Wanderlust Invocation
            </p>
            <p className="text-xs md:text-sm text-theme-text-secondary leading-relaxed">
              No featured items. 5★ and 4★ are drawn from the permanent pool of
              standard characters &amp; weapons. Epitomized Path doesn&apos;t apply here.
              {ratesOn && " The RATE system still works: RATE ON guarantees a 5★ character."}
              {patch !== "All" && ` Pool limited to characters released by patch ${patch}.`}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[10px] tracking-[0.25em] uppercase text-theme-text-muted">
                Standard 5★ ({pools.std5.length}):
              </span>
              {pools.std5.map((c) => (
                <span
                  key={c.id}
                  className="flex items-center gap-2 border border-theme-border bg-theme-bg/60 px-2.5 py-1 text-[11px] text-theme-text-secondary"
                >
                  <img src={c.img} alt={c.name} onError={onImgError} className="w-6 h-6 object-cover rounded-full" />
                  {c.name}
                </span>
              ))}
            </div>
          </section>
        )}

        <div className="animate-fade-up grid lg:grid-cols-[360px_1fr] gap-8" style={{ animationDelay: "80ms" }}>
          {/* ===== BANNER CARD ===== */}
          <section className="genshin-frame bg-theme-card/60 backdrop-blur-sm p-6 h-fit lg:sticky lg:top-28">
            <div className="flex items-center justify-between mb-5 gap-3">
              <p className="text-[10px] tracking-[0.3em] uppercase text-theme-text-muted">
                {BANNER_LABELS[banner]}
                {banner === "chronicle" && (
                  <span className="ml-2 text-genshin-accent">· {CHRONICLE_REGIONS[chronicleRegion].label}</span>
                )}
              </p>
              <span className="text-[10px] tracking-widest text-genshin-accent font-bold truncate">
                {cardLabel}
              </span>
            </div>

            {/* Featured card */}
            <div className="relative overflow-hidden border border-genshin-accent/40">
              <div className="aspect-[3/4] bg-gradient-to-b from-genshin-accent-soft to-transparent relative">
                {banner === "character" && (
                  <img src={featuredChar.img} alt={featuredChar.name} onError={onImgError} className="w-full h-full object-cover" />
                )}
                {banner === "weapon" && (
                  <div className="w-full h-full flex items-center justify-center gap-4">
              <button
                onClick={() => {
                  setEpitomized(null);
                  setFatePoints(0);
                }}
                disabled={!ratesOn}
                className={`flex items-center gap-2 px-3 py-2 border transition-all duration-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                  epitomized === null
                    ? "border-genshin-accent bg-genshin-accent-soft"
                    : "border-theme-border hover:border-theme-border-hover"
                }`}
              >
                <span className="text-xs tracking-wider">No Path</span>
                {epitomized === null && <span className="text-genshin-accent text-xs">✓</span>}
              </button>
              {currentPair.map((w) => (
                      <img key={w.id} src={w.img} alt={w.name} onError={onImgError} className="h-2/3 w-1/3 object-contain drop-shadow-lg" />
                    ))}
                  </div>
                )}
                {banner === "chronicle" && (
                  <div className="w-full h-full flex items-center justify-center">
                    {designated ? (
                      <img
                        src={designated.img}
                        alt={designated.name}
                        onError={onImgError}
                        className={
                          designated.kind === "Character"
                            ? "w-full h-full object-cover"
                            : "h-2/3 w-1/2 object-contain drop-shadow-lg"
                        }
                      />
                    ) : (
                      <div className="text-center text-theme-text-muted">
                        <span className="text-4xl">✦</span>
                        <p className="mt-2 text-[10px] tracking-widest uppercase">
                          Select a 5★ to designate
                        </p>
                      </div>
                    )}
                  </div>
                )}
                {banner === "standard" && (
                  <div className="w-full h-full flex items-center justify-center">
                    <img src={yattaPortrait("Diluc")} alt="Standard" onError={onImgError} className="h-2/3 w-1/2 object-contain opacity-90" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent" />
                <p className="absolute bottom-2 inset-x-0 text-center font-heading text-lg md:text-xl text-theme-text tracking-wide">
                  {banner === "character"
                    ? featuredChar.name
                    : banner === "weapon"
                    ? "Epitome Invocation"
                    : banner === "chronicle"
                    ? designated?.name ?? "Chronicled Wish"
                    : "Wanderlust Invocation"}
                </p>
              </div>
            </div>

            {/* Pity counters */}
            <div className="mt-5 space-y-3">
              <PityBar label="5★ Pity" value={pity5} max={hard5} soft={soft5} color="#f4cd68" rate={rate5} active={ratesOn} />
              <PityBar label="4★ Pity" value={pity4} max={FOUR_HARD} soft={7} color="#b56ee0" rate={FOUR_BASE} active={ratesOn} />
            </div>

            <div className="mt-5 flex items-center justify-between text-[11px] tracking-widest uppercase">
              <span className="text-theme-text-muted">5★ Rate:</span>
              <span className="text-genshin-accent font-bold tabular-nums">
                {(rate5 * 100).toFixed(1)}%
              </span>
            </div>
            {ratesOn && (
              <div className="mt-1 flex items-center justify-between text-[10px] tracking-widest uppercase text-theme-text-muted">
                <span>Base {base5 * 100}%</span>
                {rate5 > base5 ? (
                  <span className="text-genshin-accent tabular-nums">
                    pity boost ×{(rate5 / base5).toFixed(1)}
                  </span>
                ) : (
                  <span>soft pity from {soft5} pulls</span>
                )}
              </div>
            )}

            {banner !== "chronicle" && ratesOn && (
              <div className="mt-3 flex items-center gap-2 text-[11px] tracking-widest uppercase">
                <span className="text-theme-text-muted">
                  {banner === "weapon" ? "Next 5★ weapon:" : "Next 5★ featured:"}
                </span>
                <span className={rateOn ? "text-genshin-accent font-bold" : "text-theme-text-muted"}>
                  {rateOn
                    ? banner === "weapon"
                      ? "RATE ON · GUARANTEED WEAPON"
                      : banner === "standard"
                      ? "RATE ON · CHARACTER GUARANTEED"
                      : "RATE ON · GUARANTEED"
                    : banner === "weapon"
                    ? "RATE OFF · 75/25"
                    : "RATE OFF · 50/50"}
                </span>
              </div>
            )}

            {banner === "weapon" && ratesOn && (
              <div className="mt-3 flex items-center gap-2 text-[11px] tracking-widest uppercase">
                <span className="text-theme-text-muted">Featured split:</span>
                <span className="text-genshin-accent font-bold">75 / 25</span>
              </div>
            )}

            {banner === "chronicle" && ratesOn && (
              <div className="mt-3 flex items-center justify-between text-[11px] tracking-widest uppercase">
                <span className="text-theme-text-muted">Designated 5★ odds:</span>
                <span className="text-genshin-accent font-bold">
                  {chronicleFate >= 1 ? "GUARANTEED" : "50%"}
                </span>
              </div>
            )}

            {!ratesOn && (
              <div className="mt-3 text-[10px] tracking-widest uppercase text-theme-text-muted">
                Flat rates — pity &amp; guarantees disabled
              </div>
            )}

            {/* Buttons */}
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                onClick={() => doPull(1)}
                disabled={rolling}
                className="genshin-btn py-3 text-sm tracking-[0.2em] uppercase cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
              >
                Wish ×1
              </button>
              <button
                onClick={() => doPull(10)}
                disabled={rolling}
                className="genshin-btn py-3 text-sm tracking-[0.2em] uppercase cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
              >
                Wish ×10
              </button>
            </div>

            <button
              onClick={reset}
              className="mt-3 w-full py-2 text-[11px] tracking-widest uppercase text-theme-text-muted border border-theme-border hover:text-theme-text hover:border-theme-border-hover transition cursor-pointer"
            >
              Reset Counters
            </button>

            {/* Stats */}
            <div className="mt-6 grid grid-cols-3 gap-3 text-center">
              <Stat label="5★" value={fiveCount} color={getRarityTheme(5).color} />
              <Stat label="4★" value={fourCount} color={getRarityTheme(4).color} />
              <Stat label="3★" value={threeCount} color={getRarityTheme(3).color} />
            </div>
          </section>

          {/* ===== HISTORY ===== */}
          <section className="genshin-frame bg-theme-card/60 backdrop-blur-sm p-6 min-h-[400px]">
            <div className="flex items-center justify-between mb-5">
              <p className="text-[10px] tracking-[0.3em] uppercase text-theme-text-muted">
                Pull History — {BANNER_LABELS[banner]}
              </p>
              <span className="text-[10px] tracking-widest text-theme-text-muted">
                NEWEST FIRST
              </span>
            </div>

            {history.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-24 text-theme-text-muted">
                <span className="text-4xl mb-4 opacity-60">✦</span>
                <p className="text-sm tracking-widest uppercase">Make a wish to begin</p>
                <p className="mt-2 text-xs text-theme-text-muted/70">The stars are waiting, Traveler.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {history.map((item, i) => {
                  const rTheme = getRarityTheme(item.rarity);
                  return (
                    <div
                      key={`${item.name}-${i}`}
                      className="card-lift relative border p-2 text-center animate-scale-in rounded"
                      style={{
                        borderColor: rTheme.border,
                        background: rTheme.bg,
                        boxShadow: item.fiveStar ? rTheme.glow : undefined,
                      }}
                    >
                      <span
                        className="absolute top-1.5 left-1.5 text-[9px] tracking-widest px-1.5 py-0.5 font-bold rounded"
                        style={{ color: rTheme.text, backgroundColor: rTheme.badgeBg }}
                      >
                        {item.fiveStar ? "★5" : `${item.rarity}★`}
                      </span>
                      <span className="absolute top-1.5 right-1.5 text-[8px] tracking-widest text-theme-text-muted">
                        {item.patch}
                      </span>
                      <div
                        className="mt-2 aspect-square flex items-center justify-center overflow-hidden bg-theme-bg-secondary rounded border"
                        style={{ borderColor: rTheme.border }}
                      >
                        {item.img ? (
                          <img src={item.img} alt={item.name} loading="lazy" onError={onImgError} className="w-full h-full object-cover" />
                        ) : (
                          <SwordIcon className="w-8 h-8" />
                        )}
                      </div>
                      <p className="mt-2 text-[11px] font-semibold text-theme-text leading-tight truncate" title={item.name} style={{ color: rTheme.text }}>
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-[9px] tracking-widest uppercase text-theme-text-muted truncate">
                        {item.kind}
                        {item.epitomized ? " · PATH" : ""}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* FOOTER */}
        <footer className="pt-12">
          <div className="flex items-center justify-between opacity-60 text-[11px] tracking-widest text-theme-text-muted">
            <span>LUNETTE GALLERY</span>
            <span className="hidden md:block">SIMULATOR ONLY · NO REAL CURRENCY · FOR FUN</span>
            <span>WISH SIMULATOR</span>
          </div>
        </footer>
      </div>
    </main>
  );
}

function PityBar({
  label,
  value,
  max,
  soft,
  color,
  rate,
  active,
}: {
  label: string;
  value: number;
  max: number;
  soft: number;
  color: string;
  rate: number;
  active: boolean;
}) {
  const pct = active ? Math.min(100, (value / max) * 100) : 0;
  const inSoft = active && value >= soft;
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] tracking-widest uppercase mb-1.5">
        <span className="text-theme-text-secondary">{label}</span>
        <span style={{ color }} className="font-bold">
          {value} / {max}
        </span>
      </div>
      <div className="h-1.5 bg-theme-bg-secondary overflow-hidden">
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color, opacity: inSoft ? 1 : 0.7 }}
        />
      </div>
      {inSoft && active && (
        <p className="mt-1 text-[9px] tracking-widest uppercase" style={{ color }}>
          Soft pity active · {(rate * 100).toFixed(1)}%
        </p>
      )}
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="border border-theme-border px-2 py-3">
      <p className="text-lg md:text-xl font-bold" style={{ color }}>{value}</p>
      <p className="text-[9px] tracking-widest uppercase text-theme-text-muted mt-0.5">{label}</p>
    </div>
  );
}
