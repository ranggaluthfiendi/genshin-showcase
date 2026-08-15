import test from "node:test";
import assert from "node:assert/strict";
import {
  getBaseTalentLevelCap,
  getEffectiveTalentLevelCap,
  clampBaseTalentLevel,
} from "../lib/stat-engine";

test("Character Level -> Valid Base Talent Level Cap (Genshin Progression Rules)", () => {
  // Lv 1 - 20 (Ascension 0) -> Base Cap 1
  assert.equal(getBaseTalentLevelCap(1), 1);
  assert.equal(getBaseTalentLevelCap(20), 1);

  // Lv 40 (Ascension 2) -> Base Cap 2
  assert.equal(getBaseTalentLevelCap(40), 2);

  // Lv 50 (Ascension 3) -> Base Cap 4
  assert.equal(getBaseTalentLevelCap(50), 4);

  // Lv 60 (Ascension 4) -> Base Cap 6
  assert.equal(getBaseTalentLevelCap(60), 6);

  // Lv 70 (Ascension 5) -> Base Cap 8
  assert.equal(getBaseTalentLevelCap(70), 8);

  // Lv 80 & 90 (Ascension 6) -> Base Cap 10
  assert.equal(getBaseTalentLevelCap(80), 10);
  assert.equal(getBaseTalentLevelCap(90), 10);
});

test("Character Level 60 does NOT allow base talent level 10", () => {
  const charLv = 60;
  const baseCap = getBaseTalentLevelCap(charLv);
  assert.equal(baseCap, 6, "A Level 60 character must have base talent cap 6, not 10");

  const clamped = clampBaseTalentLevel(10, charLv);
  assert.equal(clamped, 6, "Talent level 10 must be clamped to 6 for a Level 60 character");
});

test("Effective Talent Level Cap adds Constellation (+3) and Party (+1) Boosts dynamically", () => {
  // Lv60 with C3 (+3) -> 6 + 3 = 9
  assert.equal(getEffectiveTalentLevelCap(60, 3, 0), 9);

  // Lv90 with C0 -> 10
  assert.equal(getEffectiveTalentLevelCap(90, 0, 0), 10);

  // Lv90 with C3 (+3) -> 13
  assert.equal(getEffectiveTalentLevelCap(90, 3, 0), 13);

  // Lv90 with C3 (+3) and Tartaglia NA (+1) -> 14
  assert.equal(getEffectiveTalentLevelCap(90, 3, 1), 14);
});

test("Symmetrical Progression: DPS and Support use the exact same talent cap resolver", () => {
  const dpsLv = 60;
  const supportLv = 80;

  const dpsCap = getBaseTalentLevelCap(dpsLv);
  const supportCap = getBaseTalentLevelCap(supportLv);

  assert.equal(dpsCap, 6);
  assert.equal(supportCap, 10);

  // Support level 80 has talent cap 10 independently of DPS level 60
  assert.notEqual(dpsCap, supportCap);
});
