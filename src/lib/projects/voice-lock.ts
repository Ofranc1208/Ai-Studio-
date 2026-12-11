/**
 * Voice continuity for production characters. A character speaks with one voice: the one locked
 * when the cast was set. There is no fallback between providers (Gemini and the local Qwen voices
 * are different voices); when the locked voice cannot be used, the take stops and says why.
 */
import { StudioError } from "@/lib/comfy/errors";
import { effectiveApproval } from "@/lib/quality/approval";
import { VOICE_PROFILE_PIN, voiceProfilePin } from "@/lib/voices/approval";
import { IMPORT_ENGINE_ID } from "@/lib/voices/engine";
import type { VoiceProfile } from "@/lib/voices/schema";
import { readVoice } from "@/lib/voices/store";
import type { VoiceLock } from "./schema";

export type VoiceRoute = { voice: VoiceProfile; via: "gemini" | "local" };

export const isGeminiVoice = (v: VoiceProfile) => v.engine.id === IMPORT_ENGINE_ID && /gemini/i.test(`${v.engine.provider ?? ""} ${v.engine.model} ${v.displayName}`);

export function providerOf(v: VoiceProfile): string {
  return v.engine.id === IMPORT_ENGINE_ID ? v.engine.provider ?? "external" : v.engine.id;
}

export function lockVoice(voice: VoiceProfile, by: string, at: string): VoiceLock {
  return { voiceId: voice.id, provider: providerOf(voice), model: voice.engine.model, speaker: voice.characteristics.speaker, fingerprint: voiceProfilePin(voice), at, by };
}

/** Why two voices would sound like the same person in one production, or null. */
export function sameVoice(a: VoiceProfile, b: VoiceProfile): string | null {
  if (a.id === b.id) return `both use voice ${a.id}`;
  if (providerOf(a) === providerOf(b) && a.engine.model === b.engine.model && a.characteristics.speaker.toLowerCase() === b.characteristics.speaker.toLowerCase() && !a.reference && !b.reference) return `${a.id} and ${b.id} are the same ${providerOf(a)} speaker "${a.characteristics.speaker}"`;
  if (a.reference && b.reference && a.reference.sha256 === b.reference.sha256) return `${a.id} and ${b.id} are cloned from the same reference recording`;
  return null;
}

/** Every pair of cast members who would share a voice. */
export function sharedVoiceConflicts(members: Array<{ actorId: string; voice: VoiceProfile | null }>): string[] {
  const out: string[] = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const a = members[i]!;
      const b = members[j]!;
      if (!a.voice || !b.voice) continue;
      const why = sameVoice(a.voice, b.voice);
      if (why) out.push(`${a.actorId} and ${b.actorId}: ${why}`);
    }
  }
  return out;
}

/**
 * The voice this character must speak with, or a refusal that says why. Never another voice.
 * The voice must exist, be approved, still match its lock, and its provider must be reachable.
 */
export async function lockedVoiceRoute(member: { actorId: string; voiceId: string | null; voiceLock: VoiceLock | null }, geminiOn: boolean): Promise<{ route: VoiceRoute | null; why: string }> {
  const voiceId = member.voiceLock?.voiceId ?? member.voiceId;
  if (!voiceId) return { route: null, why: `${member.actorId} has no voice in the cast` };
  if (member.voiceId && member.voiceLock && member.voiceId !== member.voiceLock.voiceId) return { route: null, why: `the cast names ${member.voiceId} but the locked voice is ${member.voiceLock.voiceId}; change the voice through the cast step` };
  const voice = await readVoice(voiceId).catch(() => null);
  if (!voice) return { route: null, why: `locked voice ${voiceId} is missing from the voice library` };
  if (member.voiceLock && member.voiceLock.fingerprint !== voiceProfilePin(voice)) return { route: null, why: `voice ${voiceId} changed since it was locked on ${member.voiceLock.at} (engine, speaker, settings or reference); re-lock it on purpose before more lines are made` };
  const approval = effectiveApproval(voice.approval, { [VOICE_PROFILE_PIN]: voiceProfilePin(voice) });
  if (approval.status !== "approved") return { route: null, why: `voice ${voiceId} is not approved (${approval.reason ?? approval.status})` };
  if (voice.engine.id === IMPORT_ENGINE_ID) {
    if (!isGeminiVoice(voice)) return { route: null, why: `voice ${voiceId} is import-only; import its takes, the studio cannot speak with it` };
    if (!geminiOn) return { route: null, why: `voice ${voiceId} is a Gemini voice and Gemini is not available; no other voice is used in its place` };
    return { route: { voice, via: "gemini" }, why: `locked Gemini voice ${voice.characteristics.speaker}` };
  }
  return { route: { voice, via: "local" }, why: `locked local voice ${voice.displayName}` };
}

export function assertLockable(voice: VoiceProfile): void {
  if (voice.approval.status === "rejected") throw new StudioError("validation", `Voice ${voice.id} was rejected and cannot be locked to a character.`);
}
