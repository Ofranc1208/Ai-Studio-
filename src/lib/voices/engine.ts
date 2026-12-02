/**
 * Voice engine boundary. Studio code calls synthesize(); engines own their
 * runtime. Qwen3-TTS (local, Apache-2.0) is the only engine today. A cloud
 * engine (e.g. Google/Gemini TTS) is DEFERRED: it would register here and
 * needs an API key plus owner approval for off-box audio.
 */
import { StudioError } from "@/lib/comfy/errors";
import { QWEN3_TTS } from "./qwen3-engine";

export type SynthesisRequest = {
  text: string;
  speaker: string;
  language: string;
  instruct: string;
  seed: number;
  outputPath: string;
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
  speakers: readonly { id: string; description: string; nativeLanguage: string; presentation: "male" | "female" }[];
  synthesize(req: SynthesisRequest): Promise<SynthesisResult>;
}

export const VOICE_ENGINES: readonly VoiceEngine[] = [QWEN3_TTS];

export function getVoiceEngine(id: string): VoiceEngine {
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
