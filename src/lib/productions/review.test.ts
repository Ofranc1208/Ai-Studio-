import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyTechnical } from "@/lib/quality/gates";
import { initialQuality } from "@/lib/quality/schema";
import { replaceSceneImage } from "@/lib/scenes/register";
import { ALL_PASS, png, seedActor, seedClip, seedScene, seedVoice, useTempLibrary } from "@/lib/testing/library-fixture";
import { currentClipPins } from "@/lib/ugc/gate";
import { reviewClip } from "@/lib/ugc/review";
import { planAssembly } from "./assembly";
import { createProduction, finalApprovalCheck, registerRender, reviewProduction } from "./review";
import { FINAL_CHECK_IDS } from "./schema";
import { productionDir, readProduction } from "./store";

const gen = { modelId: "m", recipeId: null, recipeVersion: null, recipeFingerprint: null, workflowFile: null, prompt: "", negative: "", seed: null, settings: {}, identityMethod: "" };
const ownerPass = { dialogueAccuracy: "pass", voiceIdentity: "pass", avSync: "pass", facialIdentity: "pass", naturalFacialMovement: "pass" } as const;

async function setup(opts: { approveClip: boolean }) {
  await seedActor("a1", { approve: true });
  const { file } = await seedVoice("v1", { approve: true });
  await seedScene("t1", "a1", { approve: true });
  await seedScene("b1", "a1", { approve: true });
  const quality = applyTechnical(initialQuality(), { passed: true, failures: [], audio: true, video: true }, "r.json", "t");
  const base = await seedClip("c1", { actorId: "a1", voiceId: "v1", takeFile: file, sceneId: "t1", quality });
  await seedClip("c1", { ...base, pins: await currentClipPins(base) });
  if (opts.approveClip) await reviewClip("c1", { decision: "approve", by: "Owner", checks: ownerPass });
  return createProduction({ id: "p1", displayName: "Promo", segments: [{ kind: "clip", id: "c1" }, { kind: "scene", id: "b1", note: "insert" }] });
}

describe("final assembly gate", () => {
  useTempLibrary();

  it("refuses to plan or register a render with an unapproved clip", async () => {
    const p = await setup({ approveClip: false });
    await expect(planAssembly(p)).rejects.toThrow(/Final assembly of p1 refused: .*clip c1/);
    await expect(registerRender("p1", Buffer.from("mp4"))).rejects.toThrow(/refused/);
  });

  it("returns ordered approved segment files when everything is approved", async () => {
    const p = await setup({ approveClip: true });
    const plan = await planAssembly(p);
    expect(plan.segments.map((s) => `${s.kind}:${s.id}`)).toEqual(["clip:c1", "scene:b1"]);
    expect(plan.unapproved).toEqual([]);
  });

  it("allows an experimental preview edit but never approves it", async () => {
    await setup({ approveClip: false });
    await createProduction({ id: "p2", displayName: "Preview", experimental: true, segments: [{ kind: "clip", id: "c1" }] });
    const rendered = await registerRender("p2", Buffer.from("preview"));
    expect(rendered.render?.file).toBe("final_v1.mp4");
    await expect(reviewProduction("p2", { decision: "approve", by: "Owner", checks: ALL_PASS(FINAL_CHECK_IDS) })).rejects.toThrow(/experimentally/);
  });
});

describe("final production approval", () => {
  useTempLibrary();

  it("requires a render and every final check", async () => {
    await setup({ approveClip: true });
    await expect(reviewProduction("p1", { decision: "approve", by: "Owner", checks: ALL_PASS(FINAL_CHECK_IDS) })).rejects.toThrow(/no render/);
    await registerRender("p1", Buffer.from("final"), { codec: "h264", maxZoom: 1.0 });
    await expect(reviewProduction("p1", { decision: "approve", by: "Owner", checks: { ...ALL_PASS(FINAL_CHECK_IDS), noAggressiveZoom: "fail" } })).rejects.toThrow(/noAggressiveZoom/);
    const ok = await reviewProduction("p1", { decision: "approve", by: "Owner", checks: ALL_PASS(FINAL_CHECK_IDS) });
    expect(ok.approval.status).toBe("approved");
    expect((await finalApprovalCheck(ok)).ok).toBe(true);
  });

  it("is invalidated when an upstream scene is regenerated (cascade through the clip)", async () => {
    await setup({ approveClip: true });
    await registerRender("p1", Buffer.from("final"));
    await reviewProduction("p1", { decision: "approve", by: "Owner", checks: ALL_PASS(FINAL_CHECK_IDS) });
    await replaceSceneImage("t1", { bytes: png(1088, 1920, "t1-v2"), name: "v2.png" }, gen);
    const check = await finalApprovalCheck(await readProduction("p1"));
    expect(check).toMatchObject({ ok: false, reason: expect.stringContaining("clip c1") });
  });

  it("is invalidated when the render file is replaced out of band", async () => {
    await setup({ approveClip: true });
    const p = await registerRender("p1", Buffer.from("final"));
    await reviewProduction("p1", { decision: "approve", by: "Owner", checks: ALL_PASS(FINAL_CHECK_IDS) });
    await writeFile(path.join(productionDir("p1"), p.render!.file), Buffer.from("tampered"));
    expect(await finalApprovalCheck(await readProduction("p1"))).toMatchObject({ ok: false, reason: expect.stringContaining("final.video") });
  });
});
