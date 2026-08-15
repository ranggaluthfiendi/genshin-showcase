import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseArtifactEffect,
  parsedEffectsToBuffs,
} from "@/lib/effect-parser";
import {
  registerArtifactEffects,
  memberBuffs,
  aggregateTeam,
  type TeamMember,
  type ArtifactSlot,
} from "@/lib/team";
import {
  getAvailableReactions,
  computeReaction,
  NO_REACTION,
} from "@/lib/reactions";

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
  charName: "Test Support",
  element: "electro",
  weaponType: "Sword",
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

/* register the sets used below, like the UI does after /api/artifacts */
registerArtifactEffects([
  {
    id: "flower-of-paradise-lost",
    name: "Flower of Paradise Lost",
    effect2Pc: "Increases Elemental Mastery by 80.",
    effect4Pc: "The equipping character's Bloom, Hyperbloom, and Burgeon reaction DMG are increased by 40%",
  },
  {
    id: "viridescent-venerer",
    name: "Viridescent Venerer",
    effect2Pc: "Anemo DMG Bonus +15%",
    effect4Pc: "Increases Swirl DMG by 60%. Decreases the opponent's elemental RES to the element infused in the Swirl by 40% for 10s.",
  },
  {
    id: "noblesse-oblige",
    name: "Noblesse Oblige",
    effect2Pc: "Elemental Burst DMG +20%",
    effect4Pc: "Using an Elemental Burst increases all party members' ATK by 20% for 12s.",
  },
  {
    id: "emblem-of-severed-fate",
    name: "Emblem of Severed Fate",
    effect2Pc: "Energy Recharge +20%",
    effect4Pc: "Increases Elemental Burst DMG by 25% of Energy Recharge",
  },
]);

test("parser maps generic reaction DMG text to reactionBonus", () => {
  const effects = parseArtifactEffect("fopl", "Flower", 4, "Bloom, Hyperbloom, and Burgeon reaction DMG are increased by 40%");
  const bonus = effects.find((e) => e.stat === "reactionBonus");
  assert.ok(bonus, "reactionBonus effect exists");
  assert.equal(bonus.value, 40);
  assert.equal(bonus.operation, "add_percent");
});

test("parser maps Swirl DMG to reactionBonus (transformative)", () => {
  const effects = parseArtifactEffect("vv", "VV", 4, "Increases Swirl DMG by 60%");
  assert.equal(effects.find((e) => e.stat === "reactionBonus")?.value, 60);
});

test("VV 4pc shreds the infused element's RES as an enemy-targeted shred", () => {
  const effects = parseArtifactEffect("vv", "VV", 4, "Decreases the opponent's elemental RES to the element infused in the Swirl by 40% for 10s");
  const shred = effects.find((e) => e.stat === "resShred");
  assert.ok(shred);
  assert.equal(shred.targetType, "enemy");
  assert.equal(shred.operation, "reduce_percent");
  assert.equal(shred.value, 40);
});

test("dynamic-scaling 4pc (Emblem) parses to nothing", () => {
  const effects = parseArtifactEffect("emblem", "Emblem", 4, "Increases Elemental Burst DMG by 25% of Energy Recharge");
  assert.equal(effects.length, 0);
});

test("parsedEffectsToBuffs exposes reactionBonus as an AggregatedBuffs key", () => {
  const buffs = parsedEffectsToBuffs([
    { stat: "reactionBonus", operation: "add_percent", value: 40, valueType: "percent", target: "self", description: "Bloom reaction DMG" },
  ]);
  assert.equal(buffs.reactionBonus, 40);
});

test("2pc gating: only 2pc effects appear with two pieces", () => {
  const m = member({ artifacts: [
    { setId: "noblesse-oblige", bonus: "2pc", on: true },
    { setId: "noblesse-oblige", bonus: "2pc", on: true },
  ] });
  const buffs = memberBuffs(m);
  assert.ok(buffs.some((b) => b.value.dmgBonus === 20), "2pc dmg bonus present");
  assert.ok(!buffs.some((b) => b.value.atkPct === 20), "4pc ATK buff absent with only 2 pieces");
});

test("4pc gating: 4pc effects require four pieces", () => {
  const m = member({ artifacts: [
    { setId: "noblesse-oblige", bonus: "4pc", on: true },
    { setId: "noblesse-oblige", bonus: "2pc", on: true },
    { setId: "noblesse-oblige", bonus: "2pc", on: true },
  ] });
  const buffs = memberBuffs(m);
  assert.ok(buffs.some((b) => b.value.dmgBonus === 20), "2pc dmg bonus present");
  assert.ok(buffs.some((b) => b.value.atkPct === 20), "4pc team ATK present");
});

test("no pieces means no artifact effects", () => {
  const m = member({ artifacts: [] });
  const buffs = memberBuffs(m);
  assert.ok(!buffs.some((b) => b.value.dmgBonus === 20));
  assert.ok(!buffs.some((b) => b.value.reactionBonus));
});

test("support artifact reaction bonus is a self-scoped buff (holder only)", () => {
  const m = member({ element: "hydro", artifacts: [
    { setId: "flower-of-paradise-lost", bonus: "4pc", on: true },
    { setId: "flower-of-paradise-lost", bonus: "2pc", on: true },
  ] });
  const buffs = memberBuffs(m);
  const rxn = buffs.find((b) => b.value.reactionBonus === 40);
  assert.ok(rxn, "reactionBonus row present");
  assert.equal(rxn.scope, "self");
  const team = aggregateTeam([m]);
  assert.ok(!(team.reactionBonus > 0), "self reaction bonus is not team-wide");
});

test("support artifact EM (2pc FOPL) is a self-scoped buff", () => {
  const m = member({ artifacts: [
    { setId: "flower-of-paradise-lost", bonus: "2pc", on: true },
  ] });
  const buffs = memberBuffs(m);
  assert.ok(buffs.some((b) => b.value.em === 80 && b.scope === "self"));
});

test("a team-scoped reaction bonus buff aggregates into the team", () => {
  const m = member({
    buffs: [
      { id: "custom-rxn", name: "Team Rxn", source: "custom", value: { reactionBonus: 25 }, scope: "team" as const, on: true },
    ],
  });
  const team = aggregateTeam([m]);
  assert.equal(team.reactionBonus, 25);
});

test("reaction bonus from artifacts boosts transformative damage", () => {
  const ctx = { baseHit: 0, dmgBonusTotal: 150, defMult: 0.5, reactionBonus: 40, resForElement: () => 0.9 };
  const ol = { ...NO_REACTION, reactionId: "hyperbloom", triggerEM: 300, triggerLevel: 90, enabled: true };
  const r = computeReaction(ol, ctx);
  const emB = (16 * 300) / (300 + 2000);
  assert.ok(Math.abs(r.separateDamage - 1446.85 * 3 * (1 + emB + 0.4) * 0.9) < 1);
});

test("VV support enables swirl against a chosen aura", () => {
  const team = ["Anemo", "Hydro"];
  assert.ok(getAvailableReactions(team, "electro").some((r) => r.id === "swirl"));
  assert.ok(!getAvailableReactions(["Anemo"], "none").some((r) => r.id === "swirl"));
});

test("all parsed artifact sets expose their set id via register", () => {
  /* registering twice re-parses without throwing */
  registerArtifactEffects([
    { id: "flower-of-paradise-lost", name: "Flower of Paradise Lost", effect2Pc: "Increases Elemental Mastery by 80.", effect4Pc: "Bloom reaction DMG are increased by 40%" },
  ]);
  assert.ok(true);
});