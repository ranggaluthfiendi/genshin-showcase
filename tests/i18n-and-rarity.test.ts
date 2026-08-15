import test from "node:test";
import assert from "node:assert/strict";
import { getTranslation, TRANSLATIONS, type Locale } from "../lib/i18n";
import { getRarityTheme, RARITY_THEMES, type RarityLevel } from "../lib/rarity";

test("Localization Engine provides complete English translations without accidental Indonesian terms", () => {
  const en = TRANSLATIONS.en;
  assert.equal(en["dps.title"], "Main DPS");
  assert.equal(en["stat.baseAtk"], "Base ATK");
  assert.equal(en["stat.totalAtk"], "Total ATK");
  assert.equal(en["stat.flatAtk"], "Flat ATK");
  assert.equal(en["support.title"], "Support Characters");
  assert.equal(en["showcase.saveTitle"], "Showcase Management");
  assert.ok(en["dps.baselineHint"].includes("★ = baseline indicator"));
  assert.ok(!en["dps.baselineHint"].includes("patokan"));
});

test("Localization Engine provides complete Indonesian translations for all corresponding keys", () => {
  const enKeys = Object.keys(TRANSLATIONS.en);

  for (const key of enKeys) {
    assert.ok(key in TRANSLATIONS.id, `Missing Indonesian key: ${key}`);
    const val = (TRANSLATIONS.id as Record<string, string>)[key];
    assert.ok(val && val.length > 0, `Empty translation for key: ${key}`);
  }
});

test("Localization Engine safely falls back to English when an unknown locale or key is requested", () => {
  assert.equal(getTranslation("dps.title", "en"), "Main DPS");
  assert.equal(getTranslation("dps.title", "id"), "Main DPS");
  assert.equal(getTranslation("common.save", "id"), "Simpan");
  // Unknown key fallback returns humanized string
  assert.equal(getTranslation("custom.unknownKey", "en"), "unknown Key");
});

test("Centralized Rarity System maps 1★ through 5★ to standardized color tokens, borders, badges, and glows", () => {
  const r5 = getRarityTheme(5);
  assert.equal(r5.rarity, 5);
  assert.equal(r5.color, "#e6ac00");
  assert.equal(r5.name, "5-Star");
  assert.equal(r5.stars, "★★★★★");
  assert.ok(r5.glow.includes("rgba(230, 172, 0"));

  const r4 = getRarityTheme(4);
  assert.equal(r4.rarity, 4);
  assert.equal(r4.color, "#a356db");
  assert.equal(r4.name, "4-Star");
  assert.equal(r4.stars, "★★★★");

  const r3 = getRarityTheme(3);
  assert.equal(r3.rarity, 3);
  assert.equal(r3.color, "#4682b4");
  assert.equal(r3.name, "3-Star");

  const r2 = getRarityTheme(2);
  assert.equal(r2.rarity, 2);
  assert.equal(r2.color, "#2e8b57");

  const r1 = getRarityTheme(1);
  assert.equal(r1.rarity, 1);
  assert.equal(r1.color, "#718096");
});

test("Centralized Rarity System clamps out-of-range rarities safely", () => {
  assert.equal(getRarityTheme(0).rarity, 1);
  assert.equal(getRarityTheme(6).rarity, 5);
  assert.equal(getRarityTheme(null).rarity, 5);
  assert.equal(getRarityTheme(undefined).rarity, 5);
});
