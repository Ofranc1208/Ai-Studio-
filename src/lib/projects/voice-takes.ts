/**
 * Draft step "Make the voices": one dialogue take per talking shot (its short
 * lines, spoken in one breath so the clip stays continuous). Voice choice:
 * the actor's project voice, else their primary voice; a Gemini primary is
 * used when the app has Gemini configured, otherwise the actor's free local
 * Qwen3 designed voice on the RTX is used automatically. Delivery comes from
 * the lines' own VOICE DIRECTION (Gemini takes it as the style; the local
 * designed voice keeps its own instruct, which is its identity). Measured
 * checks (length, pace, clipping, pitch range; WER when a local ASR result
 * exists) are a report: every take waits for the owner's listen. At most two
 * attempts per shot when a measured check fails.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Actor } from "@/lib/actors/schema";
import { readActor } from "@/lib/actors/store";
import type { BrandProfile } from "@/lib/brands/brands";
import { IMPORT_ENGINE_ID } from "@/lib/voices/engine";
import { geminiSpeak, geminiTtsEnabled, geminiTtsModel } from "@/lib/voices/gemini-tts";
import { generateSpeech } from "@/lib/voices/generate";
import { ASR_MODEL, asrAvailable, transcribe } from "@/lib/voices/asr";
import { readBrandProfile } from "@/lib/brands/store";
import { importTake } from "@/lib/voices/import";
import { measureTake, takeChecks, wordErrorRate, type Presentation, type TakeCheck } from "@/lib/voices/measure";
import type { VoiceProfile } from "@/lib/voices/schema";
import { readVoice, voiceDir } from "@/lib/voices/store";
import { castOf } from "./cast";
import { claimGpu, releaseGpu } from "./gpu-lock";
import { orderedShots } from "./shots";
import { readProject, writeProject } from "./store";
import type { Project, Shot } from "./schema";

/** The brand name as it is said, for TTS only (the take keeps the real spelling). From the brand profile, never hardcoded. */
export const sayable = (text: string, brand: Pick<BrandProfile, "name" | "pronunciation"> | null) =>
  brand?.pronunciation ? text.split(new RegExp(`\\b${escapeRegExp(brand.name)}\\b`, "i")).join(brand.pronunciation) : text;
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The Gemini style: the voice's own instruct (its identity), then this shot's line directions. */
export const geminiStyle = (voice: VoiceProfile, direction: string) => [voice.characteristics.instruct ?? "", direction].map((x) => x.trim()).filter(Boolean).join("; ");

export type VoiceRoute = { voice: VoiceProfile; via: "gemini" | "local" };
export type VoiceTakeResult = { shotId: string; voiceId: string | null; via: VoiceRoute["via"] | null; file: string | null; checksPassed: boolean; attempts: number; checks: TakeCheck[]; direction: string; directionApplied: boolean; error?: string };

export type VoiceDeps = {
  speakLocal: (voice: VoiceProfile, text: string, seed: number) => Promise<VoiceProfile>;
  speakGemini: (voice: VoiceProfile, text: string, style: string, projectId: string) => Promise<VoiceProfile>;
  geminiOn: () => boolean;
  /** Local speech recognizer for the WER check; null = not installed (the check is skipped and said so). */
  transcribe?: ((file: string, hint: string) => Promise<string>) | null;
};

const DEFAULT_DEPS: VoiceDeps = {
  speakLocal: (voice, text, seed) => generateSpeech(voice, { text, seed }),
  speakGemini: async (voice, text, style, projectId) =>
    importTake(voice, { bytes: await geminiSpeak(text, voice.characteristics.speaker, style, { projectId }), text, source: { provider: "Google Gemini TTS", model: geminiTtsModel(), voice: voice.characteristics.speaker, license: "Google Gemini API terms (paid)", usageRights: "Commercial use under the owner's Gemini API account" } }),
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

/** The VOICE DIRECTION of a shot's lines, in order, without repeats ("" when the lines give none). */
export function shotDirection(p: { script: Pick<Project["script"], "lines"> }, s: Pick<Shot, "lineIds">): string {
  const byId = new Map(p.script.lines.map((l) => [l.id, l.voiceDirection.trim()]));
  return [...new Set(s.lineIds.map((id) => byId.get(id) ?? "").filter(Boolean))].join("; ");
}

/**
 * Talking shots that need a take: no take attached, a take the owner rejected, or a take of
 * other words than the shot's lines now (compared as spoken, with the brand's pronunciation).
 * A take waiting for the owner's listen is kept (it is never re-bought just because nobody has
 * approved it yet).
 */
async function needsTake(s: Shot, spoken: string): Promise<boolean> {
  if (s.technique !== "talking") return false;
  if (!s.audio || s.audio.kind !== "voiceTake" || !s.audio.id || !s.audio.file) return true;
  const v = await readVoice(s.audio.id).catch(() => null);
  const t = v?.samples.find((x) => x.file === s.audio!.file);
  if (!t) return true;
  return t.approval?.status === "rejected" || t.text.trim() !== spoken.trim();
}

export async function makeVoiceTakes(projectId: string, opts: { cancelled?: () => boolean; onProgress?: (done: number, total: number) => void } = {}, deps: VoiceDeps = DEFAULT_DEPS): Promise<VoiceTakeResult[]> {
  const p0 = await readProject(projectId);
  const lines = new Map(p0.script.lines.map((l) => [l.id, l.narration]));
  const brand = p0.brandId ? await readBrandProfile(p0.brandId).catch(() => null) : null;
  const todo: Shot[] = [];
  for (const s of orderedShots(p0)) if (shotText(lines, s) && (await needsTake(s, sayable(shotText(lines, s), brand)))) todo.push(s);
  const results: VoiceTakeResult[] = [];
  if (!todo.length) return results;
  const owner = `voices ${projectId}`;
  let asr = deps.transcribe ?? null;
  const names = [brand?.name, ...p0.cast.map((c) => c.actorId.split("-").slice(-2).join(" "))].filter((x): x is string => Boolean(x));
  claimGpu(owner);
  try {
    for (const s of todo) {
      if (opts.cancelled?.()) break;
      opts.onProgress?.(results.length, todo.length);
      const text = shotText(lines, s);
      const direction = shotDirection(p0, s);
      const res: VoiceTakeResult = { shotId: s.id, voiceId: null, via: null, file: null, checksPassed: false, attempts: 0, checks: [], direction, directionApplied: false };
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
        res.directionApplied = route.via === "gemini" && Boolean(direction);
        let best: { file: string; checks: TakeCheck[]; durationS: number; score: number } | null = null;
        for (let attempt = 1; attempt <= 2 && !best?.checks.every((c) => c.ok); attempt++) {
          res.attempts = attempt;
          const before = new Set(route.voice.samples.map((x) => x.file));
          const seed = (route.voice.characteristics.seed ?? 1234) + (attempt - 1) * 7919;
          const spoken = sayable(text, brand);
          const after = route.via === "gemini" ? await deps.speakGemini(route.voice, spoken, geminiStyle(route.voice, direction), projectId) : await deps.speakLocal(route.voice, spoken, seed);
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
        res.checksPassed = best!.checks.every((c) => c.ok);
        const werDone = best!.checks.some((c) => c.label.startsWith("words match"));
        const report = `${res.checksPassed ? "measured checks passed" : `measured checks failed: ${best!.checks.filter((c) => !c.ok).map((c) => c.label).join(", ")}`}${werDone ? ` (words checked by ${ASR_MODEL})` : "; words not checked"}; needs your listen`;
        const cur = await readProject(projectId);
        const at = new Date().toISOString();
        const shots = cur.shots.map((x) => (x.id === s.id ? { ...x, refs: { ...x.refs, characterId: actorId, voiceId: route.voice.id }, audio: { kind: "voiceTake" as const, id: route.voice.id, file: best!.file, sha256: null, version: null, note: report }, durationS: Math.round(best!.durationS * 100) / 100 } : x));
        await writeProject({ ...cur, shots, history: [...cur.history, { at, event: "voice_take", detail: `${s.id} ${route.via} ${best!.file} pending review; ${report}${direction ? `; direction ${res.directionApplied ? "applied" : "not applied (local voice)"}: ${direction}` : ""}` }], updatedAt: at });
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
