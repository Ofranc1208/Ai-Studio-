/**
 * Talking-clip gates: which inputs may drive a production clip, and whether a
 * saved clip is still approved for use in a final production.
 */
import path from "node:path";
import { actorReferenceCheck, actorReferencePins } from "@/lib/actors/approval";
import { readActor } from "@/lib/actors/store";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { effectiveApproval, enforceGate, type GateCheck, type GateResult, type Pins } from "@/lib/quality/approval";
import { loadSceneContext, sceneChecks, scenePins } from "@/lib/scenes/approval";
import { readScene } from "@/lib/scenes/store";
import { dialogueChecks, dialoguePins, findTake, takeSha } from "@/lib/voices/approval";
import { readVoice } from "@/lib/voices/store";
import type { TalkingInputs } from "./inputs";
import type { UgcClip } from "./schema";
import { ugcDir } from "./store";

export const CLIP_VIDEO_PIN = "clip.video";

/** Checks and current pins for the actor reference, scene still (if any) and dialogue take. */
export async function talkingInputState(src: Pick<TalkingInputs, "actor" | "scene" | "voice" | "take"> & { sha256: { audio: string } }): Promise<{ checks: GateCheck[]; pins: Pins }> {
  const actorPins = await actorReferencePins(src.actor);
  const checks: GateCheck[] = [actorReferenceCheck(src.actor, actorPins)];
  let pins: Pins = { ...actorPins };
  if (src.scene) {
    const ctx = await loadSceneContext(src.scene);
    checks.push(...sceneChecks(ctx, { includeActor: false }));
    pins = { ...pins, ...scenePins(ctx) };
  }
  checks.push(...dialogueChecks(src.voice, src.take, src.sha256.audio));
  return { checks, pins: { ...pins, ...dialoguePins(src.voice, src.sha256.audio) } };
}

/** Production clips refuse unapproved inputs; experimental runs proceed and are stamped. */
export async function gateTalkingInputs(src: TalkingInputs, experimental: boolean): Promise<GateResult & { pins: Pins }> {
  const { checks, pins } = await talkingInputState(src);
  return { ...enforceGate("Talking clip", checks, { experimental }), pins };
}

/** Re-derive a saved clip's pins from the current files and records. */
export async function currentClipPins(clip: UgcClip): Promise<Pins> {
  const actor = await readActor(clip.actorId);
  const voice = await readVoice(clip.voiceId);
  const take = findTake(voice, clip.takeFile);
  const scene = clip.sceneId ? await readScene(clip.sceneId) : null;
  const { pins } = await talkingInputState({ actor, scene, voice, take, sha256: { audio: await takeSha(voice, take) } });
  return { ...pins, [CLIP_VIDEO_PIN]: await sha256FileOrMissing(path.join(ugcDir(clip.id), clip.videoFile)) };
}

/** Pure: a clip is usable downstream only if approved, not experimental, and nothing it pinned has changed. */
export function clipApprovalCheck(clip: UgcClip, current: Pins): GateCheck {
  const label = `clip ${clip.id}`;
  if (clip.experimental) return { label, ok: false, reason: "experimental clip" };
  const status = clip.quality.production.status === "production_approved" ? "approved" : "pending_review";
  const eff = effectiveApproval({ status, pins: Object.keys(clip.pins).length ? clip.pins : undefined }, current);
  return eff.status === "approved" ? { label, ok: true } : { label, ok: false, reason: eff.reason ?? clip.quality.production.status };
}
