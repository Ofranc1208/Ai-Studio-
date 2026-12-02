import { describe, expect, it } from "vitest";
import { png, seedActor, seedScene, useTempLibrary } from "@/lib/testing/library-fixture";
import { loadSceneContext, sceneChecks } from "./approval";
import { replaceSceneImage, requestSceneRegeneration } from "./register";
import { readScene } from "./store";

const gen = { modelId: "m", recipeId: null, recipeVersion: null, recipeFingerprint: null, workflowFile: null, prompt: "", negative: "", seed: null, settings: {}, identityMethod: "" };
const usable = async (id: string) => sceneChecks(await loadSceneContext(await readScene(id))).every((c) => c.ok);

describe("single-scene regeneration request", () => {
  useTempLibrary();

  it("rejects the current version, records the next slot, and starts nothing else", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    await seedScene("t2", "a1", { approve: true });
    const s = await requestSceneRegeneration("t1", { by: "Owner", notes: "hands" });
    expect(s).toMatchObject({ version: 1, approval: { status: "rejected", notes: "hands" }, pendingRegeneration: { version: 2, by: "Owner" } });
    await expect(requestSceneRegeneration("t1", { by: "Owner" })).rejects.toThrow(/already has a pending/);
    expect(await usable("t1")).toBe(false);
    expect(await usable("t2")).toBe(true);
  });

  it("the next image fills the slot as v2 and clears the request; v1 is kept", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    await requestSceneRegeneration("t1", { by: "Owner" });
    const s = await replaceSceneImage("t1", { bytes: png(1088, 1920, "v2"), name: "v2.png" }, gen);
    expect(s).toMatchObject({ version: 2, image: { file: "scene_v2.png" }, pendingRegeneration: null, approval: { status: "pending_review" } });
    expect(s.history.at(-1)?.detail).toMatch(/fulfils regeneration request/);
  });
});
