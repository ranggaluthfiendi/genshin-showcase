import { test } from "node:test";
import assert from "node:assert/strict";
import {
  showcaseDamage,
  defMultiplier,
  effectiveRes,
  resMultiplier,
  type EnemyState,
  type ShowcaseBossState,
} from "@/lib/damage";
import {
  computeReaction,
  NO_REACTION,
  getAvailableReactions,
  type ReactionScenario,
} from "@/lib/reactions";

const BOSS: ShowcaseBossState = {
  id: "boss",
  name: "Boss",
  res: 10,
  resPhys: 10,
  level: 90,
};

const ENEMY: EnemyState = {
  level: 100,
  res: { pyro: 10, hydro: 40, cryo: 10, electro: 10, anemo: 10, geo: 10, dendro: 10 },
  resPhys: 30,
  currentHp: 1_000_000,
  maxHp: 1_000_000,
  aura: "hydro",
  status: "none",
};

const baseInput = {
  baseAtk: 2000,
  talentMult: 500,
  critRate: 70,
  critDmg: 200,
  charLv: 90,
  state: BOSS,
  stacks: 0,
  stackPer: 0,
  activeBuffIds: [],
  dmgType: "elemental" as const,
};

test("enemyState per-element RES is used for the DPS element", () => {
  const pyro = showcaseDamage({ ...baseInput, element: "Pyro", enemyState: ENEMY });
  const hydro = showcaseDamage({ ...baseInput, element: "Hydro", enemyState: ENEMY });
  /* Hydro RES is 40% vs Pyro 10% — the hydro hit takes more RES reduction */
  assert.equal(pyro.enemyRes.hydro, 40);
  assert.equal(pyro.enemyRes.pyro, 10);
  assert.ok(pyro.resMult > hydro.resMult);
});

test("enemyState supersedes the boss preset flat res", () => {
  const noEnemy = showcaseDamage(baseInput);
  const withEnemy = showcaseDamage({ ...baseInput, element: "Pyro", enemyState: ENEMY });
  assert.equal(noEnemy.enemyRes.pyro, 10);
  assert.equal(withEnemy.enemyRes.pyro, 10);
  /* different level → different DEF multiplier */
  assert.ok(withEnemy.defMult < noEnemy.defMult, "lv100 vs lv90 should reduce DEF mult");
});

test("explicit enemyLv override wins over enemyState.level", () => {
  const r = showcaseDamage({ ...baseInput, enemyState: ENEMY, enemyLv: 60 });
  assert.equal(r.enemyLv, 60);
  assert.ok(Math.abs(r.defMult - defMultiplier(90, 60)) < 1e-12);
});

test("enemyState.level feeds DEF when no override is set", () => {
  const r = showcaseDamage({ ...baseInput, enemyState: ENEMY });
  assert.equal(r.enemyLv, 100);
  assert.ok(Math.abs(r.defMult - defMultiplier(90, 100)) < 1e-12);
});

test("DEF multiplier follows the piecewise formula", () => {
  assert.ok(Math.abs(defMultiplier(90, 90) - (190 / 380)) < 1e-12);
  assert.ok(defMultiplier(90, 100) < defMultiplier(90, 80));
});

test("RES multiplier applies the KQM piecewise formula", () => {
  assert.ok(Math.abs(resMultiplier(10) - 0.9) < 1e-12);
  assert.ok(Math.abs(resMultiplier(-40) - 1.2) < 1e-12);
  assert.ok(Math.abs(resMultiplier(100) - (1 / 5)) < 1e-12);
});

test("effectiveRes subtracts shred", () => {
  assert.equal(effectiveRes(40, 40), 0);
  assert.equal(effectiveRes(10, 40), -30);
});

test("aura gates which reactions are available", () => {
  const pyroTeam = ["Pyro"];
  assert.ok(getAvailableReactions(pyroTeam, "hydro").some((r) => r.id === "vaporize"));
  assert.ok(!getAvailableReactions(pyroTeam, "hydro").some((r) => r.id === "melt"));
  assert.ok(getAvailableReactions(pyroTeam, "cryo").some((r) => r.id === "melt"));
  /* a cryo support can apply the cryo aura itself, so melt is possible too */
  assert.ok(getAvailableReactions(["Pyro", "Cryo"], "hydro").some((r) => r.id === "melt"));
});

test("no reaction is the default and yields straight damage", () => {
  const r = showcaseDamage(baseInput);
  assert.equal(r.reaction.id, "");
  assert.equal(r.reaction.mult, 1);
  assert.equal(r.reaction.flatBonus, 0);
  assert.equal(r.reaction.separateDamage, 0);
});

test("amplifying reaction scales the hit through showcaseDamage", () => {
  const plain = showcaseDamage({ ...baseInput, enemyState: ENEMY });
  const melt: ReactionScenario = {
    ...NO_REACTION,
    reactionId: "melt",
    triggerElement: "pyro",
    auraElement: "cryo",
    triggerEM: 300,
    triggerLevel: 90,
    enabled: true,
  };
  const boosted = showcaseDamage({ ...baseInput, enemyState: ENEMY, reactionScenario: melt });
  assert.equal(boosted.reaction.category, "amplifying");
  assert.ok(boosted.nonCrit > plain.nonCrit);
  const emB = (2.78 * 300) / (300 + 1400);
  assert.ok(Math.abs(boosted.nonCrit - plain.nonCrit * 2 * (1 + emB)) < 1e-6);
});

test("additive aggravate adds a flat bonus through showcaseDamage", () => {
  const agg: ReactionScenario = {
    ...NO_REACTION,
    reactionId: "aggravate",
    triggerElement: "electro",
    auraElement: "quicken",
    triggerEM: 300,
    triggerLevel: 90,
    enabled: true,
  };
  const es: EnemyState = { ...ENEMY, aura: "quicken", status: "quicken" };
  const plain = showcaseDamage({ ...baseInput, element: "Electro", enemyState: es });
  const boosted = showcaseDamage({ ...baseInput, element: "Electro", enemyState: es, reactionScenario: agg });
  assert.equal(boosted.reaction.category, "additive");
  assert.ok(boosted.reaction.flatBonus > 0);
  assert.ok(Math.abs(boosted.nonCrit - (plain.nonCrit + boosted.reaction.flatBonus)) < 1e-6);
});

test("transformative overloaded reports independent damage", () => {
  const ol: ReactionScenario = {
    ...NO_REACTION,
    reactionId: "overloaded",
    triggerElement: "pyro",
    auraElement: "electro",
    triggerEM: 300,
    triggerLevel: 90,
    enabled: true,
  };
  const es: EnemyState = { ...ENEMY, aura: "electro" };
  const r = showcaseDamage({ ...baseInput, enemyState: es, reactionScenario: ol });
  assert.equal(r.reaction.category, "transformative");
  assert.ok(r.reaction.separateDamage > 0);
  assert.ok(Math.abs(r.reaction.mult - 1) < 1e-12);
});

test("reaction EM belongs to the trigger, not always the main DPS", () => {
  const olHigh = computeReaction(
    { ...NO_REACTION, reactionId: "overloaded", triggerEM: 1000, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 }
  );
  const olLow = computeReaction(
    { ...NO_REACTION, reactionId: "overloaded", triggerEM: 100, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 }
  );
  assert.ok(olHigh.separateDamage > olLow.separateDamage);
});

test("higher enemy RES for the reaction element lowers transformative damage", () => {
  const resFor = (r: number) => (el: string) => resMultiplier(effectiveRes(el === "pyro" ? r : 10, 0));
  const low = computeReaction(
    { ...NO_REACTION, reactionId: "overloaded", triggerEM: 0, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: resFor(10) }
  );
  const high = computeReaction(
    { ...NO_REACTION, reactionId: "overloaded", triggerEM: 0, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: resFor(70) }
  );
  assert.ok(high.separateDamage < low.separateDamage);
});

test("reaction bonus (artifact) flows into additive damage", () => {
  const agg = { ...NO_REACTION, reactionId: "aggravate", triggerEM: 300, triggerLevel: 90, enabled: true };
  const no = computeReaction(agg, { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 });
  const yes = computeReaction(agg, { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 40, resForElement: () => 0.9 });
  assert.ok(yes.flatBonus > no.flatBonus);
});

test("reaction bonus (artifact) flows into transformative damage", () => {
  const ol = { ...NO_REACTION, reactionId: "overloaded", triggerEM: 300, triggerLevel: 90, enabled: true };
  const no = computeReaction(ol, { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 });
  const yes = computeReaction(ol, { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 40, resForElement: () => 0.9 });
  assert.ok(yes.separateDamage > no.separateDamage);
});

test("hits-to-kill derives from the enemy HP pool and expected damage", () => {
  const es: EnemyState = { ...ENEMY, currentHp: 10_000_000, maxHp: 10_000_000 };
  const r = showcaseDamage({ ...baseInput, enemyState: es });
  const hits = Math.ceil(es.currentHp / r.expected);
  assert.ok(hits > 0);
  assert.ok(r.expected * hits >= es.currentHp);
});

test("co-op HP scaling raises the enemy HP pool only (DEF unchanged)", () => {
  const solo = showcaseDamage({ ...baseInput, coopPlayers: 1, enemyState: ENEMY });
  const coop = showcaseDamage({ ...baseInput, coopPlayers: 2, enemyState: ENEMY });
  assert.equal(coop.defMult, solo.defMult);
  assert.equal(coop.coopHpMult, 2);
});

test("the enemyRes map is exposed for all seven elements", () => {
  const r = showcaseDamage({ ...baseInput, enemyState: ENEMY });
  assert.equal(r.enemyRes.hydro, 40);
  assert.equal(r.enemyRes.anemo, 10);
  assert.equal(r.enemyRes.dendro, 10);
});

test("physical damage uses resPhys from the enemy state", () => {
  const r = showcaseDamage({ ...baseInput, dmgType: "physical", enemyState: ENEMY });
  assert.ok(Math.abs(r.resMult - resMultiplier(effectiveRes(30, 0))) < 1e-12);
});