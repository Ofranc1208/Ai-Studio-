/** Test-only project helpers (temp library only, see library-fixture). */
import { createScene, attachSceneEvidence } from "@/lib/scenes/register";
import { loadSceneContext, requiredSceneChecks, reviewScene } from "@/lib/scenes/approval";
import { writeScene } from "@/lib/scenes/store";
import type { ProjectInput } from "@/lib/projects/schema";
import { ALL_PASS, png } from "./library-fixture";

/** A small valid plan: one B-roll shot and one still-motion shot. */
export function plan(overrides: Partial<ProjectInput> = {}): ProjectInput {
  return {
    id: "demo",
    displayName: "Demo short",
    format: { durationS: 8, width: 1080, height: 1920, fps: 30, maxCutS: 3 },
    script: { lines: [{ id: "l1", narration: "Hello." }] },
    shots: [
      { id: "s1", order: 1, durationS: 4, technique: "broll-i2v", lineIds: ["l1"], motionPrompt: "slow push across the table" },
      { id: "s2", order: 2, durationS: 4, technique: "still-motion" },
    ],
    ...overrides,
  };
}

/** Approved actor-less scene with real image bytes (used by the editor golden test). */
export async function seedApprovedPlate(id: string, bytes: Buffer) {
  let scene = await createScene(
    { id, kind: "broll", displayName: id, description: "", actorId: null, projectId: "demo", generation: { modelId: "test", recipeId: null, recipeVersion: null, recipeFingerprint: null, workflowFile: null, prompt: "", negative: "", seed: 1, settings: {}, identityMethod: "" }, dialogue: null, experimental: false },
    { bytes, name: "plate.png" },
  );
  scene = await attachSceneEvidence(id, { bytes: png(10, 10, "cmp"), name: "compare.png" });
  return writeScene(reviewScene(await loadSceneContext(scene), { decision: "approve", by: "Owner", checks: ALL_PASS(requiredSceneChecks(scene)) }));
}
