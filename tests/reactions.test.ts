import { test } from "node:test";
import assert from "node:assert/strict";
import {
  REACTION_REGISTRY,
  getAvailableReactions,
  getReactionById,
  getReactionTriggers,
  computeReaction,
  NO_REACTION,
  type ReactionScenario,
  type AuraType,
} from "@/lib/reactions";

const ctx = {
  baseHit: 0,
  dmgBonusTotal: 150,
  defMult: 0.5,
  reactionBonus: 0,
  resForElement: () => 0.9,
};

const scenario = (
  reactionId: string,
  over: Partial<ReactionScenario> = {}
): ReactionScenario => ({
  ...NO_REACTION,
  reactionId,
  triggerElement: getReactionById(reactionId)?.trigger ?? "physical",
  triggerEM: 300,
  triggerLevel: 90,
  ...over,
});

test("registry contains all 18 reactions across 6 categories", () => {
  assert.equal(REACTION_REGISTRY.length, 18);
  const cats = new Set(REACTION_REGISTRY.map((r) => r.category));
  assert.deepEqual([...cats].sort(), [
    "additive",
    "amplifying",
    "bloom",
    "geo",
    "status",
    "transformative",
  ]);
});

test("each amplifying reaction has a 2x or 1.5x multiplier", () => {
  for (const r of REACTION_REGISTRY.filter((x) => x.category === "amplifying")) {
    assert.ok(r.mult === 2 || r.mult === 1.5, `${r.id} mult ${r.mult}`);
  }
});

test("transformative coefficients match KQM table", () => {
  const coef = (id: string) => getReactionById(id)!.coefficient;
  assert.equal(coef("overloaded"), 2);
  assert.equal(coef("electrocharged"), 1.2);
  assert.equal(coef("superconduct"), 1);
  assert.equal(coef("swirl"), 0.6);
  assert.equal(coef("shatter"), 1.5);
  assert.equal(coef("burning"), 0.25);
  assert.equal(coef("bloom"), 1);
  assert.equal(coef("hyperbloom"), 3);
  assert.equal(coef("burgeon"), 3);
});

test("No Reaction scenario is the default and always available", () => {
  assert.equal(NO_REACTION.reactionId, "");
  assert.equal(computeReaction(NO_REACTION, ctx), NO_REACTION_RESULT());
  assert.equal(computeReaction(NO_REACTION, ctx).mult, 1);
});

function NO_REACTION_RESULT() {
  return computeReaction(NO_REACTION, ctx);
}

/* ---------------- Availability ---------------- */

test("vaporize needs pyro trigger + hydro aura or hydro in team", () => {
  assert.ok(getAvailableReactions(["Pyro"], "hydro").some((r) => r.id === "vaporize"));
  assert.ok(getAvailableReactions(["Pyro", "Hydro"], "none").some((r) => r.id === "vaporize"));
  assert.ok(!getAvailableReactions(["Hydro"], "hydro").some((r) => r.id === "vaporize"));
});

test("melt-rev fires when cryo is on the team and pyro is the aura", () => {
  assert.ok(getAvailableReactions(["Cryo"], "pyro").some((r) => r.id === "melt-rev"));
  assert.ok(!getAvailableReactions(["Cryo"], "cryo").some((r) => r.id === "melt-rev"));
});

test("overloaded appears for a pyro+electro team with no aura selected", () => {
  assert.ok(getAvailableReactions(["Pyro", "Electro"], "none").some((r) => r.id === "overloaded"));
});

test("electro-charged needs hydro + electro together", () => {
  assert.ok(getAvailableReactions(["Hydro", "Electro"], "hydro").some((r) => r.id === "electrocharged"));
  assert.ok(!getAvailableReactions(["Hydro"], "hydro").some((r) => r.id === "electrocharged"));
});

test("superconduct needs cryo + electro", () => {
  assert.ok(getAvailableReactions(["Cryo", "Electro"], "none").some((r) => r.id === "superconduct"));
  assert.ok(!getAvailableReactions(["Cryo"], "none").some((r) => r.id === "superconduct"));
});

test("swirl is available to anemo characters against any elemental aura", () => {
  const auras: AuraType[] = ["pyro", "hydro", "cryo", "electro"];
  for (const aura of auras) {
    assert.ok(getAvailableReactions(["Anemo"], aura).some((r) => r.id === "swirl"), aura);
  }
  assert.ok(!getAvailableReactions(["Anemo"], "none").some((r) => r.id === "swirl"));
});

test("crystallize is available to geo against an aura", () => {
  assert.ok(getAvailableReactions(["Geo"], "electro").some((r) => r.id === "crystallize"));
  assert.ok(getAvailableReactions(["Geo", "Pyro"], "none").some((r) => r.id === "crystallize"));
  assert.ok(!getAvailableReactions(["Geo"], "none").some((r) => r.id === "crystallize"));
});

test("aggravate requires the quicken state (dendro + electro available)", () => {
  assert.ok(getAvailableReactions(["Electro", "Dendro"], "none").some((r) => r.id === "aggravate"));
  assert.ok(getAvailableReactions(["Electro"], "quicken").some((r) => r.id === "aggravate"));
  assert.ok(!getAvailableReactions(["Electro"], "none").some((r) => r.id === "aggravate"));
});

test("spread requires the quicken state", () => {
  assert.ok(getAvailableReactions(["Dendro", "Electro"], "none").some((r) => r.id === "spread"));
  assert.ok(!getAvailableReactions(["Dendro"], "none").some((r) => r.id === "spread"));
});

test("hyperbloom and burgeon need a bloom source + the core element", () => {
  const team = ["Dendro", "Hydro", "Electro"];
  assert.ok(getAvailableReactions(team, "dendro").some((r) => r.id === "hyperbloom"));
  assert.ok(getAvailableReactions(["Dendro", "Hydro", "Pyro"], "dendro").some((r) => r.id === "burgeon"));
  assert.ok(!getAvailableReactions(["Dendro", "Electro"], "dendro").some((r) => r.id === "hyperbloom"));
});

test("freeze fires from a cryo aura + hydro trigger or the pair in team", () => {
  assert.ok(getAvailableReactions(["Hydro"], "cryo").some((r) => r.id === "freeze"));
  assert.ok(getAvailableReactions(["Cryo", "Hydro"], "none").some((r) => r.id === "freeze"));
});

test("quicken is a selectable state reaction for dendro+electro teams", () => {
  assert.ok(getAvailableReactions(["Dendro", "Electro"], "none").some((r) => r.id === "quicken"));
  assert.ok(!getAvailableReactions(["Dendro"], "none").some((r) => r.id === "quicken"));
});

test("pair reactions expose both elements as possible triggers", () => {
  assert.deepEqual(getReactionTriggers(getReactionById("overloaded")!), ["pyro", "electro"]);
  assert.deepEqual(getReactionTriggers(getReactionById("freeze")!), ["cryo", "hydro"]);
  assert.deepEqual(getReactionTriggers(getReactionById("melt")!), ["pyro"]);
});

test("empty team yields no reactions", () => {
  assert.deepEqual(getAvailableReactions([], "hydro"), []);
});

/* ---------------- Reaction math ---------------- */

test("amplifying vaporize = 2x × (1 + EM bonus) with the trigger's EM", () => {
  const r = computeReaction(scenario("vaporize", { triggerEM: 300 }), ctx);
  const emBonus = (2.78 * 300) / (300 + 1400);
  assert.ok(Math.abs(r.mult - 2 * (1 + emBonus)) < 1e-9);
  assert.equal(r.category, "amplifying");
  assert.equal(r.flatBonus, 0);
  assert.equal(r.separateDamage, 0);
});

test("reverse vaporize uses 1.5x", () => {
  const r = computeReaction(scenario("vaporize-rev", { triggerEM: 0 }), ctx);
  assert.ok(Math.abs(r.mult - 1.5) < 1e-9);
});

test("melt forward is 2x, reverse melt is 1.5x", () => {
  assert.ok(Math.abs(computeReaction(scenario("melt", { triggerEM: 0 }), ctx).mult - 2) < 1e-9);
  assert.ok(Math.abs(computeReaction(scenario("melt-rev", { triggerEM: 0 }), ctx).mult - 1.5) < 1e-9);
});

test("amplifying EM bonus increases with EM and saturates", () => {
  const low = computeReaction(scenario("melt", { triggerEM: 100 }), ctx).mult;
  const high = computeReaction(scenario("melt", { triggerEM: 1000 }), ctx).mult;
  assert.ok(high > low);
  const max = computeReaction(scenario("melt", { triggerEM: 100000 }), ctx).mult;
  assert.ok(max < 2 * (1 + 2.78) + 1e-9, `saturates below ~7.56, got ${max}`);
});

test("additive aggravate adds a flat bonus, not a multiplier", () => {
  const r = computeReaction(scenario("aggravate", { triggerEM: 300 }), ctx);
  assert.equal(r.category, "additive");
  assert.equal(r.mult, 1);
  assert.ok(r.flatBonus > 0);
});

test("additive bonus = 1.15 × levelBase × (1+5·EM) × dmg% × RES", () => {
  const r = computeReaction(scenario("spread", { triggerEM: 300 }), ctx);
  const emB = (16 * 300) / (300 + 2000);
  const expected = 1446.85 * 1.15 * (1 + 5 * emB) * 1.5 * 0.9;
  assert.ok(Math.abs(r.flatBonus - expected) < 1, `got ${r.flatBonus}, want ${expected}`);
});

test("additive aggravate scales with the reaction DMG bonus", () => {
  const no = computeReaction(scenario("aggravate", { triggerEM: 300 }), ctx);
  const bonus = computeReaction(scenario("aggravate", { triggerEM: 300 }), { ...ctx, reactionBonus: 40 });
  assert.ok(bonus.flatBonus > no.flatBonus);
  assert.ok(Math.abs(bonus.flatBonus - no.flatBonus * 1.4) < 1);
});

test("transformative overloaded deals independent damage with EM + reaction bonus", () => {
  const r = computeReaction(scenario("overloaded", { triggerEM: 300 }), {
    ...ctx,
    reactionBonus: 40,
  });
  const emB = (16 * 300) / (300 + 2000);
  const expected = 1446.85 * 2 * (1 + emB + 0.4) * 0.9;
  assert.ok(Math.abs(r.separateDamage - expected) < 1, `got ${r.separateDamage}, want ${expected}`);
});

test("transformative damage scales with the trigger character's level", () => {
  const lv60 = computeReaction(scenario("overloaded", { triggerLevel: 60, triggerEM: 0 }), ctx);
  const lv90 = computeReaction(scenario("overloaded", { triggerLevel: 90, triggerEM: 0 }), ctx);
  assert.ok(lv90.separateDamage > lv60.separateDamage);
  assert.ok(Math.abs(lv90.separateDamage / lv60.separateDamage - 1446.85 / 327.88) < 1e-9);
});

test("transformative damage respects the enemy RES for its element", () => {
  const low = computeReaction(scenario("overloaded", { triggerEM: 0 }), {
    ...ctx,
    resForElement: () => 0.9,
  });
  const high = computeReaction(scenario("overloaded", { triggerEM: 0 }), {
    ...ctx,
    resForElement: () => 0.5,
  });
  assert.ok(high.separateDamage < low.separateDamage);
});

test("bloom family uses bloom coefficients and is separate damage", () => {
  assert.ok(computeReaction(scenario("bloom", { triggerEM: 0 }), ctx).separateDamage > 0);
  const hb = computeReaction(scenario("hyperbloom", { triggerEM: 0 }), ctx).separateDamage;
  const b = computeReaction(scenario("bloom", { triggerEM: 0 }), ctx).separateDamage;
  assert.ok(Math.abs(hb - b * 3) < 1e-9);
});

test("freeze and crystallize deal no direct damage", () => {
  assert.equal(computeReaction(scenario("freeze"), ctx).separateDamage, 0);
  assert.equal(computeReaction(scenario("freeze"), ctx).flatBonus, 0);
  assert.equal(computeReaction(scenario("crystallize"), ctx).separateDamage, 0);
});

test("disabled reaction returns No Reaction", () => {
  const r = computeReaction(scenario("melt", { enabled: false }), ctx);
  assert.equal(r.id, "");
  assert.equal(r.mult, 1);
});

test("EM contribution belongs to the trigger character", () => {
  const owner = computeReaction(scenario("overloaded", { triggerEM: 500 }), ctx);
  const other = computeReaction(scenario("overloaded", { triggerEM: 50 }), ctx);
  assert.ok(owner.separateDamage > other.separateDamage);
  assert.equal(owner.em, 500);
});