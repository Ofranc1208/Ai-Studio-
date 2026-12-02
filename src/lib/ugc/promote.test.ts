import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { reviewActorReference } from "@/lib/actors/approval";
import { importMasterReference } from "@/lib/actors/reference";
import { readActor, writeActor } from "@/lib/actors/store";
import { LTX_A2V_TWO_STAGE } from "@/lib/lipsync/ltx-a2v";
import { applyTechnical } from "@/lib/quality/gates";
import { initialQuality } from "@/lib/quality/schema";
import { loadRecipe } from "@/lib/recipes/load";
import { png, seedActor, seedClip, seedVoice, useTempLibrary } from "@/lib/testing/library-fixture";
import { reviewTake, reviewVoiceProfile } from "@/lib/voices/approval";
import { readVoice, writeVoice } from "@/lib/voices/store";
import { clipApprovalCheck, currentClipPins } from "./gate";
import { clipPromotionChecks, promoteClip } from "./promote";
import { reviewClip } from "./review";
import { readUgcClip, ugcDir } from "./store";

vi.mock("@/lib/comfy/client", () => ({})); // never reach ComfyUI

const ownerPass = { dialogueAccuracy: "pass", voiceIdentity: "pass", avSync: "pass", facialIdentity: "pass", naturalFacialMovement: "pass" } as const;
const technicalPassed = () => applyTechnical(initialQuality(), { passed: true, failures: [], audio: true, video: true }, "r.json", "t");

/** A clip rendered experimentally from unapproved inputs, with full source metadata. */
async function experimentalClip(overrides: Record<string, unknown> = {}) {
  await seedActor("a1");
  const { file } = await seedVoice("v1");
  const { manifest } = loadRecipe(LTX_A2V_TWO_STAGE.recipeId);
  const base = await seedClip("c1", {
    actorId: "a1", voiceId: "v1", takeFile: file, experimental: true, engineId: LTX_A2V_TWO_STAGE.id,
    recipeId: manifest.id, recipeFingerprint: manifest.fingerprint, quality: technicalPassed(),
    repro: { recipeVersion: manifest.version, sha256: { audio: "x", portrait: "y" }, workflowFile: "workflow.api.json" },
    ...overrides,
  });
  await writeFile(path.join(ugcDir("c1"), "workflow.api.json"), "{}");
  return seedClip("c1", { ...base, pins: await currentClipPins(base) });
}

async function approveInputs(file: string) {
  await writeActor(await reviewActorReference(await readActor("a1"), { decision: "approved", by: "Owner" }));
  let voice = await writeVoice(reviewVoiceProfile(await readVoice("v1"), { decision: "approve", by: "Owner" }));
  voice = await writeVoice(await reviewTake(voice, file, { decision: "approve", by: "Owner" }));
  return voice;
}

describe("experimental clip promotion", () => {
  useTempLibrary();

  it("stays experimental while its inputs are unapproved", async () => {
    await experimentalClip();
    await expect(promoteClip("c1", { by: "Owner", checks: ownerPass })).rejects.toThrow(/stays experimental: .*actor a1 master portrait/);
    expect((await readUgcClip("c1")).experimental).toBe(true);
  });

  it("promotes once inputs are approved with the exact hashes used, technical passed and owner approves; records provenance", async () => {
    const clip = await experimentalClip();
    await approveInputs(clip.takeFile);
    const promoted = await promoteClip("c1", { by: "Owner", notes: "ok", checks: ownerPass });
    expect(promoted).toMatchObject({ experimental: false, approval: { status: "approved" }, quality: { production: { status: "production_approved" } } });
    expect(promoted.promotion).toMatchObject({ by: "Owner", technical: "technical_validation_passed", source: { seed: 42, recipeFingerprint: clip.recipeFingerprint } });
    expect(promoted.promotion?.licenses.map((l) => l.status)).toEqual(expect.arrayContaining(["cleared"]));
    expect(Object.keys(promoted.promotion!.dependencies)).toEqual(expect.arrayContaining(["actor.masterPortrait", "voice.take", "clip.video"]));
    expect(clipApprovalCheck(promoted, await currentClipPins(promoted)).ok).toBe(true);
  });

  it("stays experimental when the original metadata is incomplete", async () => {
    const clip = await experimentalClip({ repro: {} });
    await approveInputs(clip.takeFile);
    await expect(promoteClip("c1", { by: "Owner", checks: ownerPass })).rejects.toThrow(/recipe version.*input hashes.*stored workflow/);
  });

  it("stays experimental when the engine/model licence is unknown or the recipe changed", async () => {
    const a = await experimentalClip({ engineId: "unknown-engine", recipeFingerprint: "0".repeat(64) });
    await approveInputs(a.takeFile);
    const { checks } = await clipPromotionChecks(await readUgcClip("c1"));
    const failing = checks.filter((c) => !c.ok).map((c) => c.label);
    expect(failing).toEqual(expect.arrayContaining(["engine unknown-engine", "recipe ltx-2.5-a2v-two-stage"]));
  });

  it("stays experimental when an input changed after the run (master portrait replaced)", async () => {
    const clip = await experimentalClip();
    await approveInputs(clip.takeFile);
    await importMasterReference("a1", { bytes: png(720, 1280, "new"), name: "new.png" }, { by: "Owner", source: { provider: "test", license: "test" } });
    await writeActor(await reviewActorReference(await readActor("a1"), { decision: "approved", by: "Owner" }));
    await expect(promoteClip("c1", { by: "Owner", checks: ownerPass })).rejects.toThrow(/input hashes unchanged \(changed: actor.masterPortrait\)/);
  });

  it("requires technical validation and explicit owner approval; a refused promotion changes nothing", async () => {
    const clip = await experimentalClip({ quality: initialQuality() });
    await approveInputs(clip.takeFile);
    await expect(promoteClip("c1", { by: "Owner", checks: ownerPass })).rejects.toThrow(/technical validation/);
    await seedClip("c1", { ...(await readUgcClip("c1")), quality: technicalPassed() });
    await expect(promoteClip("c1", { by: "Owner", checks: { avSync: "pass" } })).rejects.toThrow(/checks not passed/);
    await expect(promoteClip("c1", { by: " " })).rejects.toThrow(/Reviewer/);
    expect((await readUgcClip("c1")).experimental).toBe(true);
  });

  it("does not weaken the normal gate: experimental clips still cannot be approved by review", async () => {
    const clip = await experimentalClip();
    await approveInputs(clip.takeFile);
    await expect(reviewClip("c1", { decision: "approve", by: "Owner", checks: ownerPass })).rejects.toThrow(/experimental/);
  });
});
