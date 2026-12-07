/**
 * Draft step "Make the voices": one dialogue take per talking shot (its short
 * lines, spoken in one breath so the clip stays continuous). Voice choice:
 * the actor's project voice, else their primary voice; a Gemini primary is
 * used when the app has Gemini configured, otherwise the actor's free local
 * Qwen3 designed voice on the RTX is used automatically. A take is approved
 * automatically only when every measured check passes (length, pace,
 * clipping, pitch range; WER when a local ASR result exists). At most two
 * attempts per shot; a failed take stays attached as pending for the owner.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Actor } from "@/lib/actors/schema";
import { readActor } from "@/lib/actors/store";
import { IMPORT_ENGINE_ID } from "@/lib/voices/engine";
import { geminiSpeak, geminiTtsEnabled, geminiTtsModel } from "@/lib/voices/gemini-tts";
import { generateSpeech } from "@/lib/voices/generate";
import { ASR_MODEL, asrAvailable, transcribe } from "@/lib/voices/asr";
import { readBrandProfile } from "@/lib/brands/store";
import { importTake } from "@/lib/voices/import";
import { measureTake, takeChecks, wordErrorRate, type Presentation, type TakeCheck } from "@/lib/voices/measure";
import { reviewTake } from "@/lib/voices/approval";
import type { VoiceProfile } from "@/lib/voices/schema";
import { readVoice, voiceDir, writeVoice } from "@/lib/voices/store";
import { castOf } from "./cast";
import { claimGpu, releaseGpu } from "./gpu-lock";
import { orderedShots } from "./shots";
import { readProject, writeProject } from "./store";
import type { Shot } from "./schema";

export const AUTO_REVIEWER = "Studio auto-check";

/** How brand names should be said (TTS only; the take keeps the real spelling). */
export const PRONOUNCE: Record<string, string> = { Zynava: "Zy-NAH-va" };
export const sayable = (text: string) => Object.entries(PRONOUNCE).reduce((t, [w, say]) => t.replace(new RegExp(`\\b${w}\\b`, "gi"), say), text);
/** Delivery direction for the paid voice: warmer and unhurried, every word clear. */
export const DELIVERY = "warm, friendly and unhurried; relaxed natural pace with small pauses between sentences; every word clearly pronounced";

export type VoiceRoute = { voice: VoiceProfile; via: "gemini" | "local" };
export type VoiceTakeResult = { shotId: string; voiceId: string | null; via: VoiceRoute["via"] | null; file: string | null; approved: boolean; attempts: number; checks: TakeCheck[]; error?: string };

export type VoiceDeps = {
  speakLocal: (voice: VoiceProfile, text: string, seed: number) => Promise<VoiceProfile>;
  speakGemini: (voice: VoiceProfile, text: string, projectId: string) => Promise<VoiceProfile>;
  geminiOn: () => boolean;
  /** Local speech recognizer for the WER check; null = not installed (the check is skipped and said so). */
  transcribe?: ((file: string, hint: string) => Promise<string>) | null;
};

const DEFAULT_DEPS: VoiceDeps = {
  speakLocal: (voice, text, seed) => generateSpeech(voice, { text: sayable(text), seed }),
  speakGemini: async (voice, text, projectId) =>
    importTake(voice, { bytes: await geminiSpeak(sayable(text), voice.characteristics.speaker, `${voice.characteristics.instruct ?? ""}${voice.characteristics.instruct ? "; " : ""}${DELIVERY}`, { projectId }), text, source: { provider: "Google Gemini TTS", model: geminiTtsModel(), voice: voice.characteristics.speaker, license: "Google Gemini API terms (paid)", usageRights: "Commercial use under the owner's Gemini API account" } }),
  geminiOn: geminiTtsEnabled,
  transcribe: (file, hint) => (asrAvailable() ? transcribe(file, hint) : Promise.reject(new Error("not installed"))),
};

const isGemini = (v: VoiceProfile) => v.engine.id === IMPORT_ENGINE_ID && /gemini/i.test(`${v.engine.provider ?? ""} ${v.engine.model} ${v.displayName}`);

export const presentationOf = (a: Actor): Presentation => (a.presentation.pronoun === "His" ? "male" : a.presentation.pronoun === "Her" ? "female" : "any");

/** Which voice speaks for this actor: Gemini primary when the app can call Gemini, else the free local voice. Only approved profiles. */
export async function pickVoice(actor: Actor, projectVoiceId: string | null, geminiOn: boolean): Promise<{ route: VoiceRoute | null; why: string }> {
  const ids = [...new Set([projectVoiceId, actor.references.voiceProfile, actor.references.localVoiceProfile].filter((x): x is string => Boolean(x)))];
  const notes: string[] = [];
  for (const id of ids) {
    const v = await readVoice(id).catch(() => null);
    if (!v) { notes.push(`${id} missing`); continue; }
    if (v.approval.status !== "approved") { notes.push(`${id} not approved`); continue; }
    if (v.engine.id === IMPORT_ENGINE_ID) {
      if (isGemini(v) && geminiOn) return { route: { voice: v, via: "gemini" }, why: `Gemini voice ${v.characteristics.speaker}` };
      notes.push(`${id} is Gemini but the app has no Gemini key${isGemini(v) ? "" : " (import-only)"}`);
      continue;
    }
    return { route: { voice: v, via: "local" }, why: `local voice ${v.displayName}${notes.length ? ` (fallback: ${notes.join("; ")})` : ""}` };
  }
  return { route: null, why: notes.join("; ") || "the actor has no voice" };
}

const shotText = (lines: Map<string, string>, s: Shot) => s.lineIds.map((id) => lines.get(id) ?? "").filter(Boolean).join(" ");

/** Talking shots that need a take: no audio, or audio whose take is not approved. */
async function needsTake(s: Shot): Promise<boolean> {
  if (s.technique !== "talking") return false;
  if (!s.audio || s.audio.kind !== "voiceTake" || !s.audio.id || !s.audio.file) return true;
  const v = await readVoice(s.audio.id).catch(() => null);
  const t = v?.samples.find((x) => x.file === s.audio!.file);
  return !(t?.approval?.status === "approved");
}

export async function makeVoiceTakes(projectId: string, opts: { cancelled?: () => boolean; onProgress?: (done: number, total: number) => void } = {}, deps: VoiceDeps = DEFAULT_DEPS): Promise<VoiceTakeResult[]> {
  const p0 = await readProject(projectId);
  const lines = new Map(p0.script.lines.map((l) => [l.id, l.narration]));
  const todo: Shot[] = [];
  for (const s of orderedShots(p0)) if (await needsTake(s) && shotText(lines, s)) todo.push(s);
  const results: VoiceTakeResult[] = [];
  if (!todo.length) return results;
  const owner = `voices ${projectId}`;
  let asr = deps.transcribe ?? null;
  const brand = p0.brandId ? await readBrandProfile(p0.brandId).catch(() => null) : null;
  const names = [brand?.name, ...p0.cast.map((c) => c.actorId.split("-").slice(-2).join(" "))].filter((x): x is string => Boolean(x));
  claimGpu(owner);
  try {
    for (const s of todo) {
      if (opts.cancelled?.()) break;
      opts.onProgress?.(results.length, todo.length);
      const text = shotText(lines, s);
      const res: VoiceTakeResult = { shotId: s.id, voiceId: null, via: null, file: null, approved: false, attempts: 0, checks: [] };
      results.push(res);
      try {
        const actorId = s.refs.characterId ?? castOf(p0)[0]?.actorId;
        if (!actorId) throw new Error("no actor on this shot");
        const actor = await readActor(actorId);
        const castVoice = p0.cast.find((c) => c.actorId === actorId)?.voiceId ?? null;
        const { route, why } = await pickVoice(actor, castVoice, deps.geminiOn());
        if (!route) throw new Error(`no usable voice: ${why}`);
        res.voiceId = route.voice.id;
        res.via = route.via;
        let best: { file: string; checks: TakeCheck[]; durationS: number; score: number } | null = null;
        for (let attempt = 1; attempt <= 2 && !best?.checks.every((c) => c.ok); attempt++) {
          res.attempts = attempt;
          const before = new Set(route.voice.samples.map((x) => x.file));
          const seed = (route.voice.characteristics.seed ?? 1234) + (attempt - 1) * 7919;
          const after = route.via === "gemini" ? await deps.speakGemini(route.voice, text, projectId) : await deps.speakLocal(route.voice, text, seed);
          route.voice = after;
          const take = after.samples.find((x) => !before.has(x.file))!;
          const takePath = path.join(voiceDir(after.id), take.file);
          const bytes = await readFile(takePath);
          let wer: number | null = null;
          if (asr) {
            try { wer = wordErrorRate(text, await asr(takePath, names.join(", ")), names); } catch { asr = null; }
          }
          const m = measureTake(bytes, text, wer);
          const checks = m ? takeChecks(m, text, presentationOf(actor)) : [{ label: "readable WAV", ok: false, detail: "not 16-bit PCM" }];
          const score = checks.filter((c) => c.ok).length;
          if (!best || score > best.score) best = { file: take.file, checks, durationS: m?.durationS ?? take.durationS ?? s.durationS, score };
        }
        res.file = best!.file;
        res.checks = best!.checks;
        res.approved = best!.checks.every((c) => c.ok);
        if (res.approved) {
          const werDone = best!.checks.some((c) => c.label.startsWith("words match"));
          const notes = `Automatic: every measured check passed (${best!.checks.map((c) => `${c.label}: ${c.detail}`).join("; ")}).${werDone ? ` Words checked by the local recognizer (${ASR_MODEL}).` : " WER not measured: the local speech recognizer is not installed."}`;
          await writeVoice(await reviewTake(await readVoice(route.voice.id), best!.file, { decision: "approve", by: AUTO_REVIEWER, notes }));
        }
        const cur = await readProject(projectId);
        const at = new Date().toISOString();
        const shots = cur.shots.map((x) => (x.id === s.id ? { ...x, refs: { ...x.refs, characterId: actorId, voiceId: route.voice.id }, audio: { kind: "voiceTake" as const, id: route.voice.id, file: best!.file, sha256: null, version: null, note: res.approved ? "auto-approved on measured checks" : "needs your listen" }, durationS: Math.round(best!.durationS * 100) / 100 } : x));
        await writeProject({ ...cur, shots, history: [...cur.history, { at, event: "voice_take", detail: `${s.id} ${route.via} ${best!.file} ${res.approved ? "auto-approved" : "pending"}` }], updatedAt: at });
      } catch (e) {
        res.error = e instanceof Error ? e.message : String(e);
      }
    }
  } finally {
    releaseGpu(owner);
  }
  opts.onProgress?.(results.length, todo.length);
  return results;
}
