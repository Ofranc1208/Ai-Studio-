/** Changing one scene must not invalidate unrelated scenes, clips or productions. */
import { describe, expect, it } from "vitest";
import { applyTechnical } from "@/lib/quality/gates";
import { initialQuality } from "@/lib/quality/schema";
import { loadSceneContext, sceneChecks } from "@/lib/scenes/approval";
import { replaceSceneImage, requestSceneRegeneration } from "@/lib/scenes/register";
import { readScene } from "@/lib/scenes/store";
import { png, seedActor, seedClip, seedScene, seedVoice, useTempLibrary } from "@/lib/testing/library-fixture";
import { clipApprovalCheck, currentClipPins } from "@/lib/ugc/gate";
import { reviewClip } from "@/lib/ugc/review";
import { readUgcClip } from "@/lib/ugc/store";
import { planAssembly } from "./assembly";
import { createProduction } from "./review";

const gen = { modelId: "m", recipeId: null, recipeVersion: null, recipeFingerprint: null, workflowFile: null, prompt: "", negative: "", seed: null, settings: {}, identityMethod: "" };
const ownerPass = { dialogueAccuracy: "pass", voiceIdentity: "pass", avSync: "pass", facialIdentity: "pass", naturalFacialMovement: "pass" } as const;

async function approvedClip(id: string, sceneId: string, takeFile: string) {
  const quality = applyTechnical(initialQuality(), { passed: true, failures: [], audio: true, video: true }, "r.json", "t");
  const base = await seedClip(id, { actorId: "a1", voiceId: "v1", takeFile, sceneId, quality });
  await seedClip(id, { ...base, pins: await currentClipPins(base) });
  return reviewClip(id, { decision: "approve", by: "Owner", checks: ownerPass });
}
const sceneOk = async (id: string) => sceneChecks(await loadSceneContext(await readScene(id))).every((c) => c.ok);
const clipOk = async (id: string) => {
  const c = await readUgcClip(id);
  return clipApprovalCheck(c, await currentClipPins(c)).ok;
};

describe("scene independence", () => {
  useTempLibrary();

  it("replacing scene t2 invalidates only t2 and what was made from it", async () => {
    await seedActor("a1", { approve: true });
    const { file } = await seedVoice("v1", { approve: true });
    for (const s of ["t1", "t2", "t3"]) await seedScene(s, "a1", { approve: true });
    await approvedClip("c1", "t1", file);
    await approvedClip("c2", "t2", file);
    const p1 = await createProduction({ id: "p1", displayName: "Uses t1 only", segments: [{ kind: "clip", id: "c1" }, { kind: "scene", id: "t3" }] });

    await replaceSceneImage("t2", { bytes: png(1088, 1920, "t2-v2"), name: "v2.png" }, gen);

    expect(await sceneOk("t1")).toBe(true);
    expect(await sceneOk("t3")).toBe(true);
    expect(await sceneOk("t2")).toBe(false); // new version needs its own review
    expect(await clipOk("c1")).toBe(true);
    expect(await clipOk("c2")).toBe(false); // made from t2 v1
    expect((await planAssembly(p1)).unapproved).toEqual([]);
  });

  it("a regeneration request on one scene leaves the others usable", async () => {
    await seedActor("a1", { approve: true });
    const { file } = await seedVoice("v1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    await seedScene("t2", "a1", { approve: true });
    await approvedClip("c1", "t1", file);
    await requestSceneRegeneration("t2", { by: "Owner" });
    expect(await sceneOk("t1")).toBe(true);
    expect(await clipOk("c1")).toBe(true);
  });
});
