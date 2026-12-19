import { access, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { actorDir, readActor } from "@/lib/actors/store";
import { ALL_PASS, png, seedActor, seedScene, useTempLibrary } from "@/lib/testing/library-fixture";
import { loadSceneContext, requiredSceneChecks, reviewScene, sceneChecks } from "./approval";
import { attachSceneEvidence, createScene, replaceSceneImage } from "./register";
import { readScene, sceneFile } from "./store";

const gen = { modelId: "m", recipeId: null, recipeVersion: null, recipeFingerprint: null, workflowFile: null, prompt: "p2", negative: "", seed: 2, settings: { denoise: 0.8 }, identityMethod: "test" };
const usable = async (id: string) => sceneChecks(await loadSceneContext(await readScene(id))).every((c) => c.ok);

describe("scene asset record", () => {
  useTempLibrary();

  it("records everything needed to reproduce one scene and starts pending", async () => {
    await seedActor("a1");
    const s = await createScene(
      { id: "t1", kind: "talking", displayName: "T1", description: "medium, hands on table", actorId: "a1", projectId: "promo-x", generation: gen, dialogue: { text: "Line one.", voiceId: "v1", takeFile: "take.wav" }, experimental: false },
      { bytes: png(1088, 1920, "t1"), name: "x.png", workflow: { "1": { class_type: "KSampler" } } },
    );
    expect(s).toMatchObject({ version: 1, image: { file: "scene_v1.png", width: 1088, height: 1920 }, approval: { status: "pending_review" }, dialogue: { text: "Line one." } });
    expect(s.actorRef?.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(s.generation.workflowFile).toBe("scene_v1.workflow.api.json");
    await expect(createScene({ ...s, generation: gen, dialogue: null }, { bytes: png(), name: "y.png" })).rejects.toThrow(/already exists/);
  });

  it("requires an actor for talking scenes but not for B-roll", async () => {
    const base = { displayName: "B", description: "", projectId: null, generation: gen, dialogue: null, experimental: false };
    await expect(createScene({ ...base, id: "t2", kind: "talking", actorId: null }, { bytes: png(), name: "a.png" })).rejects.toThrow(/actor/);
    const b = await createScene({ ...base, id: "b1", kind: "broll", actorId: null }, { bytes: png(), name: "a.png" });
    expect(requiredSceneChecks(b)).not.toContain("identityVsMaster");
  });
});

describe("scene approval gate", () => {
  useTempLibrary();

  it("refuses approval without comparison evidence, without all checks, or with an unapproved master", async () => {
    await seedActor("a1");
    const s = await seedScene("t1", "a1");
    const pass = ALL_PASS(requiredSceneChecks(s));
    expect(() => reviewScene({ scene: s, imageSha: s.image.sha256, actor: null, actorPins: {} }, { decision: "approve", by: "O", checks: pass })).toThrow(/comparison/);
    const withEvidence = await attachSceneEvidence("t1", { bytes: png(4, 4, "c"), name: "master vs t1.png" });
    expect(withEvidence.qc.evidence).toEqual(["evidence_v1_master_vs_t1.png"]);
    const ctx = await loadSceneContext(withEvidence);
    expect(() => reviewScene(ctx, { decision: "approve", by: "O", checks: { ...pass, handsAndBody: "fail" } })).toThrow(/handsAndBody/);
    expect(() => reviewScene(ctx, { decision: "approve", by: "O", checks: pass })).toThrow(/master portrait is not approved/);
  });

  it("approves a checked still made against the approved master", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    expect(await usable("t1")).toBe(true);
  });

  it("regenerating one scene resets only that scene and keeps the old file", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    await seedScene("t2", "a1", { approve: true });
    const next = await replaceSceneImage("t1", { bytes: png(1088, 1920, "t1-v2"), name: "new.png" }, gen);
    expect(next).toMatchObject({ version: 2, image: { file: "scene_v2.png" }, approval: { status: "pending_review" }, qc: { evidence: [] } });
    expect(next.history.at(-1)?.detail).toMatch(/v1 approval invalidated/);
    expect(await usable("t1")).toBe(false);
    expect(await usable("t2")).toBe(true);
    await expect(access(sceneFile("t1", "scene_v1.png"))).resolves.toBeUndefined(); // v1 preserved
  });

  it("changing the master portrait invalidates every scene approved against it", async () => {
    const actor = await seedActor("a1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    await writeFile(path.join(actorDir("a1"), actor.references.masterPortrait!), png(720, 1280, "new-face"));
    const checks = sceneChecks(await loadSceneContext(await readScene("t1")));
    expect(checks.filter((c) => !c.ok).map((c) => c.reason).join(" ")).toMatch(/actor.masterPortrait/);
    expect((await readActor("a1")).approval.status).toBe("approved"); // stored status unchanged; effective status is invalidated
  });

  it("stays open when the named actor file is gone and does not treat the still as usable", async () => {
    await seedActor("a1", { approve: true });
    const scene = await seedScene("t1", "a1", { approve: true });
    const ctx = await loadSceneContext({ ...scene, actorId: "missing-actor" });
    expect(ctx.actor).toBeNull();
    expect(sceneChecks(ctx).map((c) => c.reason).join(" ")).toMatch(/actor record is missing/);
    expect(sceneChecks(ctx).every((c) => c.ok)).toBe(false);
  });

  it("an out-of-band edit of the approved image invalidates it", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    await writeFile(sceneFile("t1", "scene_v1.png"), png(1088, 1920, "edited"));
    expect(await usable("t1")).toBe(false);
  });

  it("experimental scenes can never be approved or used downstream", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("t1", "a1");
    const exp = await replaceSceneImage("t1", { bytes: png(1088, 1920, "exp"), name: "e.png" }, gen, { experimental: true });
    const withEvidence = await attachSceneEvidence("t1", { bytes: png(4, 4, "c"), name: "c.png" });
    expect(() => reviewScene({ scene: withEvidence, imageSha: exp.image.sha256, actor: null, actorPins: {} }, { decision: "approve", by: "O", checks: ALL_PASS(requiredSceneChecks(exp)) })).toThrow(/experimental/);
    expect(await usable("t1")).toBe(false);
  });
});
