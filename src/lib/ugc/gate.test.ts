import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { applyTechnical } from "@/lib/quality/gates";
import { initialQuality } from "@/lib/quality/schema";
import { replaceSceneImage, updateScene } from "@/lib/scenes/register";
import { png, seedActor, seedClip, seedScene, seedVoice, useTempLibrary, wav } from "@/lib/testing/library-fixture";
import { voiceDir } from "@/lib/voices/store";
import { clipApprovalCheck, currentClipPins, gateTalkingInputs } from "./gate";
import { generateTalkingClip } from "./generate";
import { resolveTalkingInputs } from "./inputs";
import { reviewClip } from "./review";
import { UgcClipSchema } from "./schema";
import { ugcClipExists } from "./store";

// Guard: these tests must never reach ComfyUI or the GPU. Any client call fails loudly.
vi.mock("@/lib/comfy/client", () => ({}));

const gen = { modelId: "m", recipeId: null, recipeVersion: null, recipeFingerprint: null, workflowFile: null, prompt: "", negative: "", seed: null, settings: {}, identityMethod: "" };
const ownerPass = { dialogueAccuracy: "pass", voiceIdentity: "pass", avSync: "pass", facialIdentity: "pass", naturalFacialMovement: "pass" } as const;
const technicalPassed = () => applyTechnical(initialQuality(), { passed: true, failures: [], audio: true, video: true }, "r.json", "t");

describe("talking-clip input gate", () => {
  useTempLibrary();

  it("refuses an unapproved portrait or voice and names each input", async () => {
    await seedActor("a1");
    const { file } = await seedVoice("v1");
    const src = await resolveTalkingInputs({ actorId: "a1", voiceId: "v1", takeFile: file });
    await expect(gateTalkingInputs(src, false)).rejects.toThrow(/actor a1 master portrait.*voice v1 profile.*take/);
  });

  it("refuses before any GPU work: generateTalkingClip creates nothing", async () => {
    await seedActor("a1");
    const { file } = await seedVoice("v1");
    await expect(generateTalkingClip({ id: "c1", actorId: "a1", voiceId: "v1", takeFile: file, aspect: "9:16", experimental: false })).rejects.toThrow(/Talking clip refused/);
    expect(await ugcClipExists("c1")).toBe(false);
  });

  it("allows an explicit experiment and reports the unapproved inputs", async () => {
    await seedActor("a1");
    const { file } = await seedVoice("v1", { approve: true });
    const gate = await gateTalkingInputs(await resolveTalkingInputs({ actorId: "a1", voiceId: "v1", takeFile: file }), true);
    expect(gate).toMatchObject({ experimental: true, unapproved: [expect.stringContaining("actor a1")] });
  });

  it("passes with approved inputs and pins portrait, scene, profile and take", async () => {
    await seedActor("a1", { approve: true });
    const { file } = await seedVoice("v1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    const src = await resolveTalkingInputs({ actorId: "a1", sceneId: "t1", voiceId: "v1", takeFile: file });
    expect(src.portraitName).toBe("scene_v1.png");
    const gate = await gateTalkingInputs(src, false);
    expect(gate.experimental).toBe(false);
    expect(Object.keys(gate.pins).sort()).toEqual(["actor.masterPortrait", "scene.image", "voice.profile", "voice.take"]);
  });

  it("refuses an unapproved scene even when the actor and voice are approved", async () => {
    await seedActor("a1", { approve: true });
    const { file } = await seedVoice("v1", { approve: true });
    await seedScene("t1", "a1");
    await expect(gateTalkingInputs(await resolveTalkingInputs({ actorId: "a1", sceneId: "t1", voiceId: "v1", takeFile: file }), false)).rejects.toThrow(/scene t1/);
  });

  it("takes the voice and take from the scene's dialogue audio reference", async () => {
    await seedActor("a1", { approve: true });
    const { file } = await seedVoice("v1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    await updateScene("t1", { dialogue: { text: "A test line.", voiceId: "v1", takeFile: file } });
    const src = await resolveTalkingInputs({ actorId: "a1", sceneId: "t1" });
    expect(src.takeFile).toBe(file);
  });
});

describe("clip approval and invalidation", () => {
  useTempLibrary();

  async function approvedSetup() {
    await seedActor("a1", { approve: true });
    const { file } = await seedVoice("v1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    const base = await seedClip("c1", { actorId: "a1", voiceId: "v1", takeFile: file, sceneId: "t1", quality: technicalPassed() });
    const clip = await seedClip("c1", { ...base, pins: await currentClipPins(base) });
    return { clip, file };
  }

  it("approves a clip made from approved, unchanged inputs; it is then usable downstream", async () => {
    await approvedSetup();
    const approved = await reviewClip("c1", { decision: "approve", by: "Owner", checks: ownerPass });
    expect(clipApprovalCheck(approved, await currentClipPins(approved)).ok).toBe(true);
  });

  it("never approves experimental clips (including legacy clips made from pending sources)", async () => {
    const { file } = await approvedSetup();
    await seedClip("c2", { actorId: "a1", voiceId: "v1", takeFile: file, experimental: true, quality: technicalPassed() });
    await expect(reviewClip("c2", { decision: "approve", by: "Owner", checks: ownerPass })).rejects.toThrow(/experimentally/);
    const legacy = UgcClipSchema.parse({ ...(await seedClip("c3", { actorId: "a1", voiceId: "v1", takeFile: file })), experimental: undefined, sourcePending: { portrait: true, voice: false } });
    expect(legacy.experimental).toBe(true);
  });

  it("invalidates an approved clip when its scene is regenerated", async () => {
    await approvedSetup();
    const approved = await reviewClip("c1", { decision: "approve", by: "Owner", checks: ownerPass });
    await replaceSceneImage("t1", { bytes: png(1088, 1920, "t1-v2"), name: "v2.png" }, gen);
    expect(clipApprovalCheck(approved, await currentClipPins(approved))).toMatchObject({ ok: false, reason: expect.stringContaining("scene.image") });
  });

  it("refuses to approve a clip whose dialogue take changed after generation", async () => {
    const { file } = await approvedSetup();
    await writeFile(path.join(voiceDir("v1"), file), wav(2, 24000, 5));
    await expect(reviewClip("c1", { decision: "approve", by: "Owner", checks: ownerPass })).rejects.toThrow(/voice.take/);
  });
});
