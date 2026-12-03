/**
 * Voice engine boundary. Studio code calls synthesize(); engines own their
 * runtime. Registered engines are local and Apache-2.0: Qwen3-TTS 0.6B
 * CustomVoice (nine fixed speakers) and Qwen3-TTS 1.7B designed voices
 * (VoiceDesign reference + Base clone, see qwen3-designed-engine.ts).
 * Providers stay interchangeable: audio from any other provider (e.g. Google
 * Gemini TTS rendered outside the app) enters through an import-only profile
 * (IMPORT_ENGINE_ID) and src/lib/voices/import.ts, with its provenance and
 * usage rights recorded per take. No cloud engine is built in.
 */
import { StudioError } from "@/lib/comfy/errors";
import { QWEN3_DESIGNED } from "./qwen3-designed-engine";
import { QWEN3_TTS } from "./qwen3-engine";

export type SynthesisRequest = {
  text: string;
  speaker: string;
  language: string;
  instruct: string;
  seed: number;
  outputPath: string;
  /** Designed voices: the reference take the engine clones (absolute WAV path + its transcript). */
  reference?: { audioPath: string; text: string };
};

export type SynthesisResult = {
  sampleRate: number;
  engineMeta: Record<string, unknown>;
};

export interface VoiceEngine {
  id: string;
  model: string;
  license: string;
  local: boolean;
  speakers: readonly { id: string; description: string; nativeLanguage: string; presentation: "male" | "female" | "any" }[];
  synthesize(req: SynthesisRequest): Promise<SynthesisResult>;
}

export const VOICE_ENGINES: readonly VoiceEngine[] = [QWEN3_TTS, QWEN3_DESIGNED];

/** Profiles whose takes are imported WAVs from an external provider. */
export const IMPORT_ENGINE_ID = "external-import";

export function getVoiceEngine(id: string): VoiceEngine {
  if (id === IMPORT_ENGINE_ID) throw new StudioError("validation", "This voice profile is import-only; import approved WAV takes instead of generating.");
  const engine = VOICE_ENGINES.find((e) => e.id === id);
  if (!engine) throw new StudioError("validation", `Unknown voice engine "${id}".`);
  return engine;
}

/** Fail closed: no silent fallback to a default speaker. */
export function assertSpeaker(engine: VoiceEngine, speaker: string): string {
  const match = engine.speakers.find((s) => s.id.toLowerCase() === speaker.trim().toLowerCase());
  if (!match) throw new StudioError("validation", `Speaker "${speaker}" is not offered by ${engine.id}.`);
  return match.id;
}
