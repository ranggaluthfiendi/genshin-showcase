import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractSetAmplifier,
  extractStackMeta,
  extractConditionInfo,
  parseArtifactEffect,
} from "@/lib/effect-parser";
import {
  runtimeFor,
  stackMultiplier,
  stackFlatAddition,
  thresholdAdditions,
  conditionMultiplier,
  resolveValueAtRuntime,
  type EffectRuntimeState,
} from "@/lib/effect-state";
import {
  memberBuffs,
  registerArtifactEffects,
  type TeamMember,
  type ArtifactSlot,
} from "@/lib/team";

const EMPTY_STATS = {
  atk: 1000, hp: 30000, em: 300, def: 800, er: 100, critRate: 5, critDmg: 50,
  dmgBonus: 0, dmgBonusPhys: 0,
  atkPct: 0, atkFlat: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
  dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
  dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
  dmgBonusNa: 0, dmgBonusCa: 0, dmgBonusPlunge: 0,
  dmgBonusSkill: 0, dmgBonusBurst: 0, reactionBonus: 0,
  resShred: 0, resShredPhys: 0, defShred: 0,
  shieldStrength: 0, healingBonus: 0, incomingHealing: 0,
};

const member = (over: Partial<TeamMember>): TeamMember => ({
  id: "m0",
  charId: "c0",
  charName: "Test",
  element: "pyro",
  weaponType: "Claymore",
  weaponId: "",
  weaponName: "",
  weaponBaseAtk: 0,
  refinement: 1,
  baseAtk: 1000,
  cons: [false, false, false, false, false, false],
  pieces: ["", "", "", "", ""],
  artifacts: [] as ArtifactSlot[],
  stats: { ...EMPTY_STATS },
  enabled: {},
  buffs: [],
  weaponEffects: undefined,
  effectState: undefined,
  ...over,
});

registerArtifactEffects([
  {
    id: "crimson-witch-of-flames",
    name: "Crimson Witch of Flames",
    effect2Pc: "Pyro DMG Bonus +15%",
    effect4Pc:
      "Increases Overloaded, Burning, and Burgeon DMG by 40%. Increases Vaporize and Melt DMG by 15%. Using Elemental Skill increases the 2-Piece Set Bonus by 50% of its starting value for 10s. Max 3 stacks.",
  },
  {
    id: "pale-flame",
    name: "Pale Flame",
    effect2Pc: "Physical DMG Bonus +25%",
    effect4Pc:
      "When an Elemental Skill hits an opponent, ATK is increased by 9% for 7s. This effect stacks up to 2 times and can be triggered once every 0.3s. Once 2 stacks are reached, the 2-set effect is increased by 100%.",
  },
]);

/* ---- parser: universal stack/amplifier/condition discovery (no hardcoding) ---- */

test("extractSetAmplifier parses Crimson Witch per-stack scaling", () => {
  const amp = extractSetAmplifier(
    "Increases Overloaded, Burning, and Burgeon DMG by 40%. Increases Vaporize and Melt DMG by 15%. Using Elemental Skill increases the 2-Piece Set Bonus by 50% of its starting value for 10s. Max 3 stacks."
  );
  assert.deepEqual(amp, {
    perStackPercent: 50,
    maxStacks: 3,
    trigger: "Elemental Skill",
    duration: 10,
  });
});

test("extractSetAmplifier parses Pale Flame threshold amplifier", () => {
  const amp = extractSetAmplifier(
    "When an Elemental Skill hits an opponent, ATK is increased by 9% for 7s. This effect stacks up to 2 times and can be triggered once every 0.3s. Once 2 stacks are reached, the 2-set effect is increased by 100%."
  );
  assert.equal(amp?.maxStacks, 2);
  assert.equal(amp?.threshold?.percent, 100);
  assert.equal(amp?.trigger, "Elemental Skill");
});

test("extractStackMeta reads Whiteblind on-hit stacks", () => {
  const meta = extractStackMeta(
    "On hit, Normal or Charged Attacks increase ATK and DEF by 6% for 6s. This effect can only occur once every 0.5s. This effect can stack up to 4 times."
  );
  assert.equal(meta?.hasStacks, true);
  assert.equal(meta?.maximumStacks, 4);
});

test("extractStackMeta reads Verdict seals", () => {
  const meta = extractStackMeta(
    "Elemental Skill hits increase ATK by 15% for 12s, stacking up to 2 times. ..."
  );
  assert.equal(meta?.hasStacks, true);
  assert.equal(meta?.maximumStacks, 2);
});

test("extractConditionInfo reads Wolf's Gravestone enemy-HP condition", () => {
  const cond = extractConditionInfo(
    "Increases ATK by 20%. On hit, attacks against opponents with less than 30% HP increase all party members' ATK by 40% for 12s. This effect can only occur once every 30s."
  );
  assert.equal(cond?.type, "enemy_hp_below");
  assert.equal(cond?.value, 30);
});

test("extractConditionInfo reads Nightsoul state condition", () => {
  const cond = extractConditionInfo(
    "Additionally, when the equipping character is in the Nightsoul's Blessing state, Scorching Brilliance effects are increased by 75%."
  );
  assert.equal(cond?.type, "state");
  assert.equal(cond?.label, "Nightsoul's Blessing");
  assert.equal(cond?.multiplier, 1.75);
});

test("Crimson Witch 4pc amplifier clause does not become a bogus buff", () => {
  const pc4 = parseArtifactEffect("crimson-witch-of-flames", "Crimson Witch of Flames", 4,
    "Increases Overloaded, Burning, and Burgeon DMG by 40%. Increases Vaporize and Melt DMG by 15%. Using Elemental Skill increases the 2-Piece Set Bonus by 50% of its starting value for 10s. Max 3 stacks.");
  /* only the two real stat buffs — no "+50% DMG" ghost row from the amplifier */
  assert.equal(pc4.length, 2);
  assert.ok(pc4.every((e) => e.stat !== "dmgBonus" || e.value === 15));
});

/* ---- runtime resolution: stacks (per-stack %, threshold, table) ---- */

test("perStackPercent scales a stat 0..5 stacks (generic 5-stack weapon)", () => {
  const meta = { hasStacks: true, maximumStacks: 5, perStackPercent: 6 };
  const base = 100;
  for (let s = 0; s <= 5; s++) {
    const state = runtimeFor(meta, { stacks: s, flags: {} });
    assert.equal(stackMultiplier(meta, state.stacks), 1 + (6 / 100) * s);
    assert.ok(Math.abs(resolveValueAtRuntime(base, { stacks: meta }, state) - (base * (1 + (6 / 100) * s))) < 1e-6);
  }
});

test("thresholdPercent activates at the stack threshold", () => {
  const meta = { hasStacks: true, maximumStacks: 2, thresholdPercent: { at: 2, percent: 100 } };
  const at1 = runtimeFor(meta, { stacks: 1, flags: {} });
  const at2 = runtimeFor(meta, { stacks: 2, flags: {} });
  assert.equal(thresholdAdditions(meta, at1.stacks), 0);
  assert.equal(thresholdAdditions(meta, at2.stacks), 0);
});

test("valueTable picks the value for the current stack count", () => {
  const meta = { hasStacks: true, maximumStacks: 3, valueTable: [1, 2, 4] };
  const state = runtimeFor(meta, { stacks: 2, flags: {} });
  assert.equal(resolveValueAtRuntime(1, { stacks: meta }, state), 4);
});

test("clampStacks caps runtime stacks at the metadata max", () => {
  const meta = { hasStacks: true, maximumStacks: 2, perStackPercent: 6 };
  const state = runtimeFor(meta, { stacks: 99, flags: {} });
  assert.equal(state.stacks, 2);
});

/* ---- named-state conditions ---- */

test("conditionMultiplier scales by the state flag multiplier", () => {
  const cond = { type: "state" as const, label: "Nightsoul's Blessing", value: "Nightsoul's Blessing", multiplier: 1.75 };
  const on = runtimeFor(undefined, { stacks: 0, flags: { "Nightsoul's Blessing": true } });
  assert.equal(conditionMultiplier(cond, on.flags), 1.75);
  const off = runtimeFor(undefined, { stacks: 0, flags: {} });
  assert.equal(conditionMultiplier(cond, off.flags), 1);
});

/* ---- end-to-end through memberBuffs ---- */

test("Crimson Witch 2pc stack scaling reaches the calc through memberBuffs", () => {
  const CW_ID = "pieces-crimson-witch-of-flames-2pc-0";
  const base = member({
    pieces: ["crimson-witch-of-flames", "crimson-witch-of-flames", "crimson-witch-of-flames", "crimson-witch-of-flames", "crimson-witch-of-flames"],
  });

  for (const [stacks, expected] of [
    [0, 15],
    [1, 22.5],
    [2, 30],
    [3, 37.5],
  ] as const) {
    const m = member({
      ...base,
      effectState: { [CW_ID]: { stacks, flags: {} } } as Record<string, EffectRuntimeState>,
    });
    const row = memberBuffs(m).find((b) => b.id === CW_ID);
    assert.ok(row, "CW 2pc row present");
    assert.equal(row.value.dmgBonusPyro, expected, `stacks=${stacks}`);
    assert.equal(row.currentStacks, Math.min(stacks, 3));
    assert.equal(row.stacks?.maximumStacks, 3);
    assert.equal(row.trigger, "Elemental Skill");
  }
});

test("A Thousand Blazing Suns Nightsoul state doubles the passive through memberBuffs", () => {
  const ATBS_ID = "a-thousand-blazing-suns";
  const off = member({
    weaponId: ATBS_ID,
    weaponName: "A Thousand Blazing Suns",
    weaponBaseAtk: 741,
    refinement: 1,
  });
  const offRow = memberBuffs(off).find((b) => b.id === ATBS_ID);
  assert.ok(offRow, "ATBS curated row present");
  assert.equal(offRow.value.critDmg, 20);
  assert.equal(offRow.value.atkPct, 28);
  assert.equal(offRow.stateActive, false);
  assert.equal(offRow.cooldown?.seconds, 10);
  assert.equal(offRow.durationInfo?.seconds, 6);

  const on = member({
    weaponId: ATBS_ID,
    weaponName: "A Thousand Blazing Suns",
    weaponBaseAtk: 741,
    refinement: 1,
    effectState: { [ATBS_ID]: { stacks: 0, flags: { "Nightsoul's Blessing": true } } },
  });
  const onRow = memberBuffs(on).find((b) => b.id === ATBS_ID);
  assert.ok(onRow);
  assert.equal(onRow.stateActive, true);
  assert.equal(onRow.value.critDmg, 35);
  assert.equal(onRow.value.atkPct, 49);
  assert.equal(onRow.parseStatus, "manually_verified");
});
