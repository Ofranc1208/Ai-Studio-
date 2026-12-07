/**
 * Google Gemini TTS (paid) for the actor's primary voice, used only when the
 * app itself has GEMINI_API_KEY (and STUDIO_GEMINI_TTS is not "false"). The
 * key is read from the environment and never logged. Every call is budget-guarded
 * (src/lib/cost); a reply without usage is charged its full reservation. Returns a 24 kHz mono
 * 16-bit WAV, which enters the library as an imported take with provenance.
 */
import { StudioError } from "@/lib/comfy/errors";
import { guardedCall, ProviderRejected, type Scope } from "@/lib/cost/ledger";
import { estimateTokens, TTS_TOKENS_PER_SECOND, type Usage } from "@/lib/cost/pricing";

export const GEMINI_TTS_MODEL_DEFAULT = "gemini-3.8-flash-tts";

export function geminiTtsEnabled(): boolean {
  return Boolean(process.env.GEMINI_API_KEY) && process.env.STUDIO_GEMINI_TTS !== "false";
}

export function geminiTtsModel(): string {
  return process.env.STUDIO_GEMINI_TTS_MODEL?.trim() || GEMINI_TTS_MODEL_DEFAULT;
}

export function pcmToWav(pcm: Buffer, sampleRate = 24_000): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0, "ascii");
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8, "ascii");
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36, "ascii");
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

function findAudio(o: unknown): { data: string } | null {
  if (Array.isArray(o)) { for (const v of o) { const r = findAudio(v); if (r) return r; } return null; }
  if (o && typeof o === "object") {
    const r = o as Record<string, unknown>;
    if (r.type === "audio" && typeof r.data === "string") return { data: r.data };
    for (const v of Object.values(r)) { const x = findAudio(v); if (x) return x; }
  }
  return null;
}

/** Token usage if the reply reports it (field names differ between Gemini endpoints); null when it does not. */
export function ttsUsage(j: unknown): Usage | null {
  const r = (j ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const u = r.usage ?? r.usageMetadata;
  if (!u) return null;
  const num = (...keys: string[]) => keys.map((k) => u[k]).find((v): v is number => typeof v === "number");
  const input = num("total_input_tokens", "input_tokens", "promptTokenCount");
  const output = num("total_output_tokens", "output_tokens", "candidatesTokenCount");
  return input === undefined || output === undefined ? null : { inputTokens: input, cachedInputTokens: 0, outputTokens: output, reasoningTokens: 0 };
}

/** Upper bound of audio tokens for a line: a slow 1.5 words/s plus 3 s, with half again as margin. */
export function ttsMaxOutputTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.ceil((words / 1.5 + 3) * TTS_TOKENS_PER_SECOND * 1.5);
}

/** One line in one Gemini voice with an optional style direction, on the project's AI budget. */
export async function geminiSpeak(text: string, voice: string, style: string, scope: Scope, doFetch: typeof fetch = fetch): Promise<Buffer> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new StudioError("validation", "Gemini TTS is not configured for the app.");
  const model = geminiTtsModel();
  const body = {
    model,
    input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", ...(style ? { style } : {}) }] }] }],
    response_format: { type: "audio", mime_type: "audio/l16", sample_rate: 24000 },
    generation_config: { speech_config: [{ voice }] },
  };
  return guardedCall({ scope, task: "voice-take", provider: "gemini", model, inputTokens: estimateTokens(`${text} ${style}`), maxOutputTokens: ttsMaxOutputTokens(text) }, async () => {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 120_000);
    let r: Response;
    try {
      r = await doFetch("https://generativelanguage.googleapis.com/v1beta/interactions", { method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ac.signal });
    } catch (e) {
      if (ac.signal.aborted || (e instanceof Error && e.name === "AbortError")) throw new StudioError("timeout", "Gemini TTS timed out.");
      throw e;
    } finally {
      clearTimeout(timer);
    }
    if (r.status >= 400 && r.status < 500) throw new ProviderRejected(`Gemini TTS failed (HTTP ${r.status}).`);
    if (!r.ok) throw new StudioError("unknown", `Gemini TTS failed (HTTP ${r.status}).`);
    const j = await r.json();
    const a = findAudio(j);
    if (!a) throw new StudioError("unknown", "Gemini TTS returned no audio.");
    return { value: pcmToWav(Buffer.from(a.data, "base64")), usage: ttsUsage(j) };
  });
}
