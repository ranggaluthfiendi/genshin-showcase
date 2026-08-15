import test from "node:test";
import assert from "node:assert/strict";
import {
  planArtifactSetApplication,
  ARTIFACT_SLOT_NAMES,
} from "../lib/artifact-builder";

test("Artifact Set Builder: 5 Empty Slots -> Apply 2pc and Apply 4pc", () => {
  const emptyLoadout = ["", "", "", "", ""];

  // Apply 2pc
  const plan2pc = planArtifactSetApplication(emptyLoadout, "crimson-witch-of-flames", "Crimson Witch", 2);
  assert.equal(plan2pc.alreadySatisfied, false);
  assert.equal(plan2pc.canReachWithoutReplacement, true);
  assert.equal(plan2pc.currentMatchingCount, 0);
  assert.equal(plan2pc.currentEmptyCount, 5);
  assert.equal(plan2pc.nonDestructiveMatchingCount, 2);
  assert.equal(plan2pc.replacementMatchingCount, 2);
  assert.equal(plan2pc.replacedSlotIndices.length, 0);
  assert.deepEqual(plan2pc.replacementPieces, [
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "",
    "",
    "",
  ]);

  // Apply 4pc
  const plan4pc = planArtifactSetApplication(emptyLoadout, "crimson-witch-of-flames", "Crimson Witch", 4);
  assert.equal(plan4pc.alreadySatisfied, false);
  assert.equal(plan4pc.canReachWithoutReplacement, true);
  assert.equal(plan4pc.replacementMatchingCount, 4);
  assert.equal(plan4pc.replacedSlotIndices.length, 0);
  // Priority fills Flower (0), Plume (1), Sands (2), Circlet (4) — leaving Goblet (3) off-piece/empty
  assert.deepEqual(plan4pc.replacementPieces, [
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "",
    "crimson-witch-of-flames",
  ]);
});

test("Artifact Set Builder: 1 Matching Piece + Empty Slots -> Preserves Existing Piece", () => {
  // Flower is already Crimson Witch
  const loadout = ["crimson-witch-of-flames", "", "", "", ""];

  const plan = planArtifactSetApplication(loadout, "crimson-witch-of-flames", "Crimson Witch", 4);
  assert.equal(plan.alreadySatisfied, false);
  assert.equal(plan.canReachWithoutReplacement, true);
  assert.equal(plan.currentMatchingCount, 1);
  assert.equal(plan.currentEmptyCount, 4);
  assert.equal(plan.replacementMatchingCount, 4);
  assert.equal(plan.replacedSlotIndices.length, 0);
  assert.equal(plan.replacementPieces[0], "crimson-witch-of-flames", "Preserves existing Flower");
  assert.deepEqual(plan.replacementPieces, [
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "",
    "crimson-witch-of-flames",
  ]);
});

test("Artifact Set Builder: Existing Random Artifacts -> Conflict Resolution & Safe/Replace Options", () => {
  // 1 Crimson (Flower), 2 Random (Plume, Sands), 2 Empty (Goblet, Circlet)
  const loadout = [
    "crimson-witch-of-flames",
    "noblesse-oblige",
    "gladiators-finale",
    "",
    "",
  ];

  const plan = planArtifactSetApplication(loadout, "crimson-witch-of-flames", "Crimson Witch", 4);
  
  // Conflict exists because only 2 empty slots available, but 3 needed to reach 4pc
  assert.equal(plan.alreadySatisfied, false);
  assert.equal(plan.canReachWithoutReplacement, false);
  assert.equal(plan.currentMatchingCount, 1);
  assert.equal(plan.currentOtherCount, 2);
  assert.equal(plan.currentEmptyCount, 2);

  // Option A (Keep Existing / Non-Destructive):
  // Fills the 2 empty slots with Crimson without replacing any existing artifact
  assert.equal(plan.nonDestructiveMatchingCount, 3);
  assert.equal(plan.nonDestructiveAddedCount, 2);
  assert.deepEqual(plan.nonDestructivePieces, [
    "crimson-witch-of-flames",
    "noblesse-oblige",
    "gladiators-finale",
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
  ]);

  // Option B (Replace Minimum Necessary):
  // Fills the 2 empty slots AND replaces 1 non-set artifact (Plume) to reach full 4pc Crimson
  assert.equal(plan.replacementMatchingCount, 4);
  assert.equal(plan.replacedSlotIndices.length, 1);
  assert.equal(plan.replacedSlotIndices[0], 1, "Replaces Plume (index 1)");
  assert.deepEqual(plan.replacementPieces, [
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "gladiators-finale",
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
  ]);
});

test("Artifact Set Builder: Already Satisfied 2pc or 4pc -> No-op", () => {
  const loadout2pc = [
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "",
    "",
    "",
  ];

  const plan2pc = planArtifactSetApplication(loadout2pc, "crimson-witch-of-flames", "Crimson Witch", 2);
  assert.equal(plan2pc.alreadySatisfied, true);
  assert.equal(plan2pc.canReachWithoutReplacement, true);
  assert.deepEqual(plan2pc.replacementPieces, loadout2pc);

  const loadout4pc = [
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "",
  ];

  const plan4pc = planArtifactSetApplication(loadout4pc, "crimson-witch-of-flames", "Crimson Witch", 4);
  assert.equal(plan4pc.alreadySatisfied, true);
  assert.equal(plan4pc.canReachWithoutReplacement, true);
  assert.deepEqual(plan4pc.replacementPieces, loadout4pc);
});

test("Artifact Set Builder: 5 Occupied Non-Set Artifacts -> Full Replacement Minimum Calculation", () => {
  const fullOccupied = [
    "noblesse-oblige",
    "gladiators-finale",
    "wanderers-troupe",
    "viridescent-venerer",
    "deepwood-memories",
  ];

  const plan = planArtifactSetApplication(fullOccupied, "crimson-witch-of-flames", "Crimson Witch", 4);
  assert.equal(plan.alreadySatisfied, false);
  assert.equal(plan.canReachWithoutReplacement, false);
  assert.equal(plan.currentEmptyCount, 0);
  assert.equal(plan.currentOtherCount, 5);

  // Option A (Keep Existing): 0 added
  assert.equal(plan.nonDestructiveMatchingCount, 0);
  assert.equal(plan.nonDestructiveAddedCount, 0);

  // Option B (Replace Minimum): Replaces 4 pieces (Flower, Plume, Sands, Circlet), preserving Goblet (viridescent-venerer)
  assert.equal(plan.replacementMatchingCount, 4);
  assert.equal(plan.replacedSlotIndices.length, 4);
  assert.deepEqual(plan.replacedSlotIndices, [0, 1, 2, 4]);
  assert.deepEqual(plan.replacementPieces, [
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "viridescent-venerer", // Off-piece goblet preserved!
    "crimson-witch-of-flames",
  ]);
});
