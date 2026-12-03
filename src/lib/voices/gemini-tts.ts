/**
 * Google Gemini TTS (paid) for the actor's primary voice, used only when the
 * app itself has GEMINI_API_KEY (and STUDIO_GEMINI_TTS is not "false"). The
 * key is read from the environment and never logged. Returns a 24 kHz mono
 * 16-bit WAV, which enters the library as an imported take with provenance.
 */
import { StudioError } from "@/lib/comfy/errors";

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

/** One line in one Gemini voice with an optional style direction. */
export async function geminiSpeak(text: string, voice: string, style = "", doFetch: typeof fetch = fetch): Promise<Buffer> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new StudioError("validation", "Gemini TTS is not configured for the app.");
  const body = {
    model: geminiTtsModel(),
    input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", ...(style ? { style } : {}) }] }] }],
    response_format: { type: "audio", mime_type: "audio/l16", sample_rate: 24000 },
    generation_config: { speech_config: [{ voice }] },
  };
  const r = await doFetch("https://generativelanguage.googleapis.com/v1beta/interactions", { method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new StudioError("unknown", `Gemini TTS failed (HTTP ${r.status}).`);
  const a = findAudio(await r.json());
  if (!a) throw new StudioError("unknown", "Gemini TTS returned no audio.");
  return pcmToWav(Buffer.from(a.data, "base64"));
}
