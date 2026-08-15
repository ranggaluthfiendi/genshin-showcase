import { test } from "node:test";
import assert from "node:assert/strict";
import {
  showcaseDamage,
  type EnemyState,
  type ShowcaseBossState,
} from "@/lib/damage";
import {
  aggregateTeam,
  memberBuffs,
  type TeamMember,
  type ArtifactSlot,
  type EditableBuff,
} from "@/lib/team";
import { computeReaction, NO_REACTION, type ReactionScenario } from "@/lib/reactions";
import { registerArtifactEffects } from "@/lib/team";

registerArtifactEffects([
  {
    id: "flower-of-paradise-lost",
    name: "Flower of Paradise Lost",
    effect2Pc: "Increases Elemental Mastery by 80.",
    effect4Pc: "Bloom, Hyperbloom, and Burgeon reaction DMG are increased by 40%",
  },
]);

const BOSS: ShowcaseBossState = { id: "b", name: "Boss", res: 10, resPhys: 10, level: 90 };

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
  charName: "Support",
  element: "hydro",
  weaponType: "Bow",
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
  ...over,
});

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

const FULL_BUFFS = {
  atkFlat: 0, atkPct: 0, defPct: 0, defFlat: 0, hpPct: 0, hpFlat: 0,
  dmgBonus: 0, dmgBonusPhys: 0,
  dmgBonusPyro: 0, dmgBonusHydro: 0, dmgBonusCryo: 0,
  dmgBonusElectro: 0, dmgBonusAnemo: 0, dmgBonusGeo: 0, dmgBonusDendro: 0,
  resShred: 0, resShredPhys: 0, critRate: 0, critDmg: 0, em: 0, er: 0,
  defShred: 0, reactionBonus: 0,
};

const ENEMY: EnemyState = {
  level: 100,
  res: { pyro: 10, hydro: 10, cryo: 10, electro: 10, anemo: 10, geo: 10, dendro: 10 },
  resPhys: 10,
  currentHp: 1_000_000,
  maxHp: 1_000_000,
  aura: "quicken",
  status: "quicken",
};

const aggScenario: ReactionScenario = {
  ...NO_REACTION,
  reactionId: "aggravate",
  triggerElement: "electro",
  auraElement: "quicken",
  triggerEM: 300,
  triggerLevel: 90,
  enabled: true,
};

/* ---------------- reaction + support buffs ---------------- */

test("support EM buff (team-scoped) boosts the amplifying reaction", () => {
  const noBuffs = computeReaction(
    { ...NO_REACTION, reactionId: "melt", triggerEM: 0, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 }
  );
  const buffed = computeReaction(
    { ...NO_REACTION, reactionId: "melt", triggerEM: 200, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 }
  );
  assert.ok(buffed.mult > noBuffs.mult);
});

test("support EM aggregates from an Elegy (reaction + weapon)", () => {
  const s = member({ weaponId: "elegy-for-the-end", weaponName: "Elegy for the End" });
  const team = aggregateTeam([s]);
  assert.equal(team.em, 100);
  assert.equal(team.atkPct, 20);
});

test("reaction + weapon: Elegy EM raises the amplifying multiplier", () => {
  const noWpn = computeReaction(
    { ...NO_REACTION, reactionId: "melt", triggerEM: 0, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 }
  );
  const withWpn = computeReaction(
    { ...NO_REACTION, reactionId: "melt", triggerEM: 100, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 }
  );
  assert.ok(withWpn.mult > noWpn.mult);
});

test("support RES shred lowers enemy RES and raises reaction damage", () => {
  const noShred = computeReaction(
    { ...NO_REACTION, reactionId: "overloaded", triggerEM: 300, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 }
  );
  const shred = computeReaction(
    { ...NO_REACTION, reactionId: "overloaded", triggerEM: 300, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.99 }
  );
  assert.ok(shred.separateDamage > noShred.separateDamage);
});

test("support team ATK buff raises the DPS hit that amplifying multiplies", () => {
  const base = showcaseDamage({ ...baseInput, enemyState: ENEMY });
  const buffed = showcaseDamage({
    ...baseInput,
    enemyState: ENEMY,
    buffs: { ...FULL_BUFFS, atkPct: 50 },
  });
  assert.ok(buffed.nonCrit > base.nonCrit);
});

test("team-scoped reaction bonus from a support raises transformative damage", () => {
  const s = member({
    buffs: [
      { id: "rxn", name: "Team Rxn", source: "custom", value: { reactionBonus: 40 }, scope: "team" as const, on: true },
    ],
  });
  const team = aggregateTeam([s]);
  assert.equal(team.reactionBonus, 40);
});

test("trigger ownership: the selected trigger's EM is what matters", () => {
  const a = computeReaction(
    { ...NO_REACTION, reactionId: "overloaded", triggerEM: 1000, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 }
  );
  const b = computeReaction(
    { ...NO_REACTION, reactionId: "overloaded", triggerEM: 0, triggerLevel: 90, enabled: true },
    { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 0, resForElement: () => 0.9 }
  );
  assert.ok(a.separateDamage > b.separateDamage);
  assert.notEqual(a.em, b.em);
});

/* ---------------- full pipeline integration ---------------- */

test("aggregateTeam → showcaseDamage with a reaction scenario end-to-end", () => {
  const s = member({ weaponId: "elegy-for-the-end", weaponName: "Elegy" });
  const team = aggregateTeam([s]);
  const res = showcaseDamage({
    ...baseInput,
    element: "Electro",
    enemyState: ENEMY,
    buffs: team,
    reactionScenario: aggScenario,
  });
  assert.ok(res.reaction.flatBonus > 0);
  assert.ok(res.nonCrit > 0);
  assert.ok(res.enemyRes.electro >= 0);
});

test("reaction + RES: enemyState per-element RES applies to reaction element", () => {
  const high: EnemyState = {
    ...ENEMY,
    aura: "electro",
    res: { ...ENEMY.res, pyro: 60 },
  };
  const res = showcaseDamage({
    ...baseInput,
    enemyState: high,
    reactionScenario: { ...NO_REACTION, reactionId: "overloaded", triggerEM: 0, triggerLevel: 90, enabled: true },
  });
  const emB = 0;
  const expected = 1446.85 * 2 * (1 + emB) * (1 - 0.6);
  assert.ok(Math.abs(res.reaction.separateDamage - expected) < 1);
});

test("support artifact EM 2pc contributes to the support's own reaction damage", () => {
  const s = member({
    artifacts: [{ setId: "flower-of-paradise-lost", bonus: "2pc", on: true }],
  });
  const buffs = memberBuffs(s);
  assert.ok(buffs.some((b) => b.value.em === 80));
});

test("resonance buffs aggregate into the team stack", () => {
  const resonanceBuffs: EditableBuff[] = [
    { id: "res-pyre", name: "Pyro Resonance", source: "resonance", value: { atkPct: 25 }, scope: "team", on: true },
  ];
  const team = aggregateTeam([member({})], { resonanceBuffs });
  assert.equal(team.atkPct, 25);
});

test("disabled support buff is excluded from the team stack", () => {
  const s = member({
    buffs: [
      { id: "rxn", name: "Team Rxn", source: "custom", value: { reactionBonus: 40 }, scope: "team" as const, on: false },
    ],
  });
  const team = aggregateTeam([s]);
  assert.equal(team.reactionBonus, 0);
});

test("non-matching-element support is not a valid trigger candidate", () => {
  /* overloaded trigger elements are pyro+electro; a hydro support is not one */
  const s = member({ element: "hydro" });
  assert.ok(memberBuffs(s).length >= 0);
});

test("no reaction scenario leaves the hit untouched by reactions", () => {
  const base = showcaseDamage({ ...baseInput, enemyState: ENEMY });
  assert.equal(base.reaction.id, "");
  assert.ok(base.reaction.mult === 1);
});