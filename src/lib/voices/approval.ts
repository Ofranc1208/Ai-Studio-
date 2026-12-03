/**
 * Dialogue-audio gate. A take may drive a production clip only when the voice
 * profile (identity) is approved and the take itself (the line) is approved,
 * both still matching what was approved.
 */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256, sha256FileOrMissing } from "@/lib/media/hash";
import { approvalCheck, decide, pendingApproval, type GateCheck, type Pins } from "@/lib/quality/approval";
import type { VoiceProfile, VoiceSample } from "./schema";
import { voiceDir } from "./store";

export const VOICE_PROFILE_PIN = "voice.profile";
export const VOICE_TAKE_PIN = "voice.take";

/** Identity fingerprint of a profile: engine/provider plus speaking characteristics (plus the reference take for designed voices; unchanged for others). */
export function voiceProfilePin(voice: VoiceProfile): string {
  if (voice.reference) return sha256(JSON.stringify({ engine: voice.engine, characteristics: voice.characteristics, reference: voice.reference.sha256 }));
  return sha256(JSON.stringify({ engine: voice.engine, characteristics: voice.characteristics }));
}

export function findTake(voice: VoiceProfile, file: string): VoiceSample {
  const take = voice.samples.find((s) => s.file === path.basename(file));
  if (!take) throw new StudioError("validation", `Take "${file}" is not on voice profile ${voice.id}.`);
  return take;
}

export async function takeSha(voice: VoiceProfile, take: VoiceSample): Promise<string> {
  return sha256FileOrMissing(path.join(voiceDir(voice.id), take.file));
}

/** Pure: both checks for a take whose current file hash is known. */
export function dialogueChecks(voice: VoiceProfile, take: VoiceSample, currentTakeSha: string): GateCheck[] {
  return [
    approvalCheck(`voice ${voice.id} profile`, voice.approval, { [VOICE_PROFILE_PIN]: voiceProfilePin(voice) }),
    approvalCheck(`voice ${voice.id} take ${take.file}`, take.approval ?? pendingApproval(), { [VOICE_TAKE_PIN]: currentTakeSha }),
  ];
}

export function dialoguePins(voice: VoiceProfile, currentTakeSha: string): Pins {
  return { [VOICE_PROFILE_PIN]: voiceProfilePin(voice), [VOICE_TAKE_PIN]: currentTakeSha };
}

type Decision = { decision: "approve" | "reject"; by: string; notes?: string };

export function reviewVoiceProfile(voice: VoiceProfile, input: Decision, at = new Date().toISOString()): VoiceProfile {
  const approval = decide({ ...input, pins: { [VOICE_PROFILE_PIN]: voiceProfilePin(voice) }, at });
  return { ...voice, approval, updatedAt: at };
}

/** Owner decision on one dialogue take (listened to at normal speed). Pins the take's hash. */
export async function reviewTake(voice: VoiceProfile, file: string, input: Decision, at = new Date().toISOString()): Promise<VoiceProfile> {
  const take = findTake(voice, file);
  const current = await takeSha(voice, take);
  if (input.decision === "approve") {
    if (current === "missing") throw new StudioError("validation", `Cannot approve: take ${take.file} is missing on disk.`);
    if (take.sha256 && take.sha256 !== current) throw new StudioError("validation", `Cannot approve: take ${take.file} changed after it was recorded.`);
  }
  const approval = decide({ ...input, pins: { [VOICE_TAKE_PIN]: current }, at });
  return { ...voice, samples: voice.samples.map((s) => (s.file === take.file ? { ...s, approval } : s)), updatedAt: at };
}
