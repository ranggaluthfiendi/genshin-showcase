import test from "node:test";
import assert from "node:assert/strict";
import {
  planArtifactSetApplication,
  getArtifactSlotIcon,
  formatArtifactSetName,
  ARTIFACT_SLOT_NAMES,
} from "../lib/artifact-builder";

test("Case A: 5 empty slots -> Apply 4pc requires no conflict dialog & creates 4 pieces", () => {
  const currentPieces = ["", "", "", "", ""];
  const plan = planArtifactSetApplication(currentPieces, "crimson-witch-of-flames", "Crimson Witch of Flames", 4);

  assert.equal(plan.alreadySatisfied, false);
  assert.equal(plan.canReachWithoutReplacement, true, "Empty slots can reach 4pc without conflict dialog");
  assert.equal(plan.currentEmptyCount, 5);
  assert.equal(plan.currentMatchingCount, 0);
  assert.equal(plan.currentOtherCount, 0);

  // Replacement pieces have 4 pieces and 1 empty slot (slot 3: Goblet is preserved as empty by priority)
  assert.equal(plan.replacementPieces.filter((p) => p === "crimson-witch-of-flames").length, 4);
  assert.equal(plan.replacementPieces[3], "", "Goblet slot should remain empty to preserve off-piece goblet");
  assert.deepEqual(plan.replacedSlotIndices, []);
});

test("Case B: 1 selected-set artifact, 2 random artifacts, 2 empty slots -> Triggers conflict resolution", () => {
  // Flower = Crimson, Plume = Gladiator, Sands = Wanderer, Goblet = "", Circlet = ""
  const currentPieces = ["crimson-witch-of-flames", "gladiators-finale", "wanderers-troupe", "", ""];
  const plan = planArtifactSetApplication(currentPieces, "crimson-witch-of-flames", "Crimson Witch of Flames", 4);

  assert.equal(plan.alreadySatisfied, false);
  assert.equal(plan.canReachWithoutReplacement, false, "Needs 3 pieces but only 2 empty slots exist -> requires conflict dialog");
  assert.equal(plan.currentMatchingCount, 1);
  assert.equal(plan.currentOtherCount, 2);
  assert.equal(plan.currentEmptyCount, 2);

  // Check Non-destructive Option A:
  // Preserves existing pieces, only fills the 2 empty slots -> reaches 3pc
  assert.equal(plan.nonDestructiveMatchingCount, 3);
  assert.equal(plan.nonDestructiveAddedCount, 2);
  assert.equal(plan.nonDestructivePieces[0], "crimson-witch-of-flames");
  assert.equal(plan.nonDestructivePieces[1], "gladiators-finale");
  assert.equal(plan.nonDestructivePieces[2], "wanderers-troupe");
  assert.equal(plan.nonDestructivePieces[3], "crimson-witch-of-flames");
  assert.equal(plan.nonDestructivePieces[4], "crimson-witch-of-flames");

  // Check Replace Option B:
  // Replaces exactly 1 non-set piece (Plume) + fills 2 empty slots -> reaches full 4pc
  assert.equal(plan.replacementMatchingCount, 4);
  assert.equal(plan.replacedSlotIndices.length, 1);
  assert.equal(plan.replacedSlotIndices[0], 1, "Plume (slot 1) should be replaced first according to priority");
  assert.equal(plan.replacementPieces[0], "crimson-witch-of-flames", "Flower was already matching and must be preserved");
  assert.equal(plan.replacementPieces[1], "crimson-witch-of-flames", "Replaced Plume");
  assert.equal(plan.replacementPieces[2], "wanderers-troupe", "Sands was preserved as off-piece");
  assert.equal(plan.replacementPieces[3], "crimson-witch-of-flames", "Filled empty Goblet");
  assert.equal(plan.replacementPieces[4], "crimson-witch-of-flames", "Filled empty Circlet");
});

test("Case C: User cancels -> State remains completely untouched", () => {
  const original = ["crimson-witch-of-flames", "gladiators-finale", "wanderers-troupe", "", ""];
  const currentCopy = [...original];

  const plan = planArtifactSetApplication(currentCopy, "crimson-witch-of-flames", "Crimson Witch of Flames", 4);
  // User cancels: we do not call onApplyPieces, state remains exactly original
  assert.deepEqual(currentCopy, original);
});

test("Case D & E: Existing selected-set pieces are preserved & minimum replacement occurs", () => {
  // Flower = Crimson, Plume = Crimson, Sands = Gladiator, Goblet = Gladiator, Circlet = Gladiator
  const currentPieces = [
    "crimson-witch-of-flames",
    "crimson-witch-of-flames",
    "gladiators-finale",
    "gladiators-finale",
    "gladiators-finale",
  ];
  const plan = planArtifactSetApplication(currentPieces, "crimson-witch-of-flames", "Crimson Witch of Flames", 4);

  assert.equal(plan.currentMatchingCount, 2);
  assert.equal(plan.currentOtherCount, 3);
  assert.equal(plan.currentEmptyCount, 0);
  assert.equal(plan.canReachWithoutReplacement, false);

  // Both existing Crimson pieces must be preserved
  assert.equal(plan.replacementPieces[0], "crimson-witch-of-flames");
  assert.equal(plan.replacementPieces[1], "crimson-witch-of-flames");

  // Replaces exactly 2 pieces (Sands and Circlet), preserving Goblet as off-piece
  assert.equal(plan.replacedSlotIndices.length, 2);
  assert.deepEqual(plan.replacedSlotIndices, [2, 4]); // Sands (2) and Circlet (4)
  assert.equal(plan.replacementPieces[3], "gladiators-finale", "Goblet preserved as off-piece");
  assert.equal(plan.replacementMatchingCount, 4);
});

test("Case G: Slot Icon Resolution provides valid, non-empty, slot-specific URLs", () => {
  const dummySet = {
    id: "nymphs-dream",
    name: "Nymph's Dream",
    rarity: 5,
    icon: "UI_RelicIcon_15035_1",
  };

  // Check all 5 slots (Flower: 0, Plume: 1, Sands: 2, Goblet: 3, Circlet: 4)
  const flowerIcon = getArtifactSlotIcon(dummySet, 0);
  const plumeIcon = getArtifactSlotIcon(dummySet, 1);
  const sandsIcon = getArtifactSlotIcon(dummySet, 2);
  const gobletIcon = getArtifactSlotIcon(dummySet, 3);
  const circletIcon = getArtifactSlotIcon(dummySet, 4);

  assert.ok(flowerIcon.includes("UI_RelicIcon_15035_4.png"), "Flower must have _4 suffix");
  assert.ok(plumeIcon.includes("UI_RelicIcon_15035_2.png"), "Plume must have _2 suffix");
  assert.ok(sandsIcon.includes("UI_RelicIcon_15035_5.png"), "Sands must have _5 suffix");
  assert.ok(gobletIcon.includes("UI_RelicIcon_15035_1.png"), "Goblet must have _1 suffix");
  assert.ok(circletIcon.includes("UI_RelicIcon_15035_3.png"), "Circlet must have _3 suffix");

  // Format set name helper
  const formatted = formatArtifactSetName("crimson-witch-of-flames");
  assert.equal(formatted, "Crimson Witch Of Flames");
});
