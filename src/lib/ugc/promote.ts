/**
 * Promote an experimental talking clip to production. All of: verified source
 * metadata, cleared model licensing, inputs now approved with the exact hashes
 * used, technical validation passed, explicit owner approval; provenance is
 * recorded. Anything missing keeps the clip experimental. Existing gates are
 * unchanged: this only adds checks in front of the ordinary owner review.
 */
import { access } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { LIPSYNC_ENGINES } from "@/lib/lipsync/engine";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { changedPins, type GateCheck, type Pins } from "@/lib/quality/approval";
import type { ReviewInput } from "@/lib/quality/gates";
import { enforcePromotion, licenseRecords, modelLicenseCheck, presentCheck } from "@/lib/quality/promotion";
import { loadRecipe } from "@/lib/recipes/load";
import { readActor } from "@/lib/actors/store";
import { readScene } from "@/lib/scenes/store";
import { findTake, takeSha } from "@/lib/voices/approval";
import { readVoice } from "@/lib/voices/store";
import { CLIP_VIDEO_PIN, talkingInputState } from "./gate";
import { withOwnerReview } from "./review";
import type { UgcClip } from "./schema";
import { readUgcClip, ugcDir, writeUgcClip } from "./store";

const REQUIRED_PINS = ["actor.masterPortrait", "voice.profile", "voice.take", CLIP_VIDEO_PIN];

async function exists(p: string): Promise<boolean> {
  return access(p).then(() => true, () => false);
}

function recipeCheck(clip: UgcClip): { check: GateCheck; modelIds: string[] } {
  const label = `recipe ${clip.recipeId}`;
  try {
    const { manifest } = loadRecipe(clip.recipeId);
    if (manifest.fingerprint !== clip.recipeFingerprint) return { check: { label, ok: false, reason: "recipe changed since generation (fingerprint differs)" }, modelIds: manifest.modelIds };
    return { check: { label, ok: true }, modelIds: manifest.modelIds };
  } catch {
    return { check: { label, ok: false, reason: "recipe not found" }, modelIds: [] };
  }
}

/** Every promotion check for a clip, without side effects (also used by the UI to show what is missing). */
export async function clipPromotionChecks(clip: UgcClip): Promise<{ checks: GateCheck[]; modelIds: string[]; current: Pins }> {
  const repro = clip.repro as { recipeVersion?: string; sha256?: Record<string, string>; workflowFile?: string };
  const checks: GateCheck[] = [
    { label: "experimental clip", ok: clip.experimental, reason: "clip is not experimental; use the normal review" },
    presentCheck("recipe id", clip.recipeId),
    presentCheck("recipe fingerprint", clip.recipeFingerprint),
    presentCheck("recipe version", repro.recipeVersion),
    presentCheck("seed", clip.seed),
    presentCheck("input hashes", repro.sha256),
    ...REQUIRED_PINS.map((k) => presentCheck(`pin ${k}`, clip.pins[k])),
  ];
  checks.push({
    label: "stored workflow",
    ok: Boolean(repro.workflowFile) && (await exists(path.join(/*turbopackIgnore: true*/ ugcDir(clip.id), repro.workflowFile ?? "workflow.api.json"))),
    reason: "workflow.api.json missing",
  });

  const recipe = recipeCheck(clip);
  checks.push(recipe.check);
  const engine = LIPSYNC_ENGINES.find((e) => e.id === clip.engineId);
  checks.push(engine ? { label: `engine ${clip.engineId}`, ok: true } : { label: `engine ${clip.engineId}`, ok: false, reason: "unknown engine" });
  const modelIds = [...new Set([...(engine ? [engine.modelId] : []), ...recipe.modelIds])];
  if (!modelIds.length) checks.push(modelLicenseCheck(null));
  checks.push(...modelIds.map(modelLicenseCheck));

  // Dependencies: inputs approved now, and identical to what the run used.
  const actor = await readActor(clip.actorId);
  const voice = await readVoice(clip.voiceId);
  const take = findTake(voice, clip.takeFile);
  const scene = clip.sceneId ? await readScene(clip.sceneId) : null;
  const state = await talkingInputState({ actor, scene, voice, take, sha256: { audio: await takeSha(voice, take) } });
  checks.push(...state.checks);
  const current = { ...state.pins, [CLIP_VIDEO_PIN]: await sha256FileOrMissing(path.join(ugcDir(clip.id), clip.videoFile)) };
  const changed = Object.keys(clip.pins).length ? changedPins(clip.pins, current) : ["(no pins)"];
  checks.push(changed.length ? { label: "input hashes unchanged", ok: false, reason: `changed: ${changed.join(", ")}` } : { label: "input hashes unchanged", ok: true });

  checks.push(
    clip.quality.technical.status === "technical_validation_passed"
      ? { label: "technical validation", ok: true }
      : { label: "technical validation", ok: false, reason: clip.quality.technical.status },
  );
  return { checks, modelIds, current };
}

export async function promoteClip(id: string, input: Omit<ReviewInput, "decision">): Promise<UgcClip> {
  if (!input.by.trim()) throw new StudioError("validation", "Reviewer name is required.");
  const clip = await readUgcClip(id);
  const { checks, modelIds, current } = await clipPromotionChecks(clip);
  enforcePromotion(`clip ${id}`, checks);
  const now = new Date().toISOString();
  // Explicit owner approval through the ordinary review rules (all owner checks must pass).
  const reviewed = withOwnerReview({ ...clip, experimental: false }, { ...input, decision: "approve" }, now);
  if (reviewed.quality.production.status !== "production_approved") throw new StudioError("validation", `Promotion of clip ${id} refused: owner approval incomplete.`);
  return writeUgcClip({
    ...reviewed,
    promotion: {
      at: now,
      by: input.by,
      notes: input.notes,
      source: { recipeId: clip.recipeId, recipeFingerprint: clip.recipeFingerprint, recipeVersion: (clip.repro as { recipeVersion?: string }).recipeVersion, engineId: clip.engineId, seed: clip.seed, promptId: clip.promptId, inputSha256: (clip.repro as { sha256?: unknown }).sha256 },
      licenses: licenseRecords(modelIds),
      dependencies: current,
      technical: clip.quality.technical.status,
    },
  });
}
