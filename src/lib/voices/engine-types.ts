/** Shared voice-engine types.
 *
 * Kept out of engine.ts so implementations can import them without
 * importing the engine registry (which imports the implementations).
 */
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
