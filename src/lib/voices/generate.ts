/** Generate one voice take for a profile through its registered engine. */
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 as hashOf } from "@/lib/media/hash";
import { readWavInfo } from "@/lib/media/wav";
import { pendingApproval } from "@/lib/quality/approval";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { assertSpeaker, getVoiceEngine } from "./engine";
import type { VoiceProfile } from "./schema";
import { voiceDir, writeVoice } from "./store";

export type GenerateSpeechInput = {
  text: string;
  speaker?: string;
  language?: string;
  instruct?: string;
  seed?: number;
};

export async function generateSpeech(voice: VoiceProfile, input: GenerateSpeechInput): Promise<VoiceProfile> {
  const text = input.text.trim();
  if (!text) throw new StudioError("validation", "A script is required.");
  const engine = getVoiceEngine(voice.engine.id);
  const speaker = assertSpeaker(engine, input.speaker?.trim() || voice.characteristics.speaker);
  const language = input.language?.trim() || voice.characteristics.language;
  const instruct = (input.instruct ?? voice.characteristics.instruct).trim();
  const seed = input.seed ?? voice.characteristics.seed ?? Math.floor(Math.random() * 2 ** 31);

  const dir = voiceDir(voice.id);
  await mkdir(dir, { recursive: true });
  const fileName = `take_${new Date().toISOString().replace(/[:.]/g, "-")}.wav`;
  const wavPath = path.join(dir, fileName);

  const started = Date.now();
  const reference = voice.reference ? { audioPath: path.join(dir, voice.reference.file), text: voice.reference.text } : undefined;
  const result = await engine.synthesize({ text, speaker, language, instruct, seed, outputPath: wavPath, reference });
  const bytes = await readFile(wavPath);
  const info = readWavInfo(bytes);
  if (!info) throw new StudioError("unknown", "TTS engine did not produce a readable WAV.");
  const sha256 = hashOf(bytes);
  const engineMeta = { ...result.engineMeta, elapsedMs: Date.now() - started };

  await writeJsonAtomic(`${wavPath}.json`, {
    schema: "studio.sidecar.v1",
    file: fileName,
    created: new Date().toISOString(),
    recipe: { id: engine.id },
    inputs: { text, speaker, language, instruct, seed, ...(voice.reference ? { reference: voice.reference.file, referenceSha256: voice.reference.sha256 } : {}) },
    models: [{ file: engine.model }],
    audio: { sha256, sampleRate: info.sampleRate, channels: info.channels, durationS: info.durationS },
    licence_ok_for_business: engine.license === "Apache-2.0",
    engine: engineMeta,
  });

  const now = new Date().toISOString();
  return writeVoice({
    ...voice,
    characteristics: { ...voice.characteristics, speaker, language, instruct },
    samples: [
      ...voice.samples,
      {
        file: fileName,
        text,
        createdAt: now,
        engine: engineMeta,
        seed,
        sha256,
        durationS: info.durationS,
        sampleRate: info.sampleRate,
        source: { kind: "engine", provider: engine.id, model: engine.model, voice: speaker, license: engine.license },
        approval: pendingApproval(),
      },
    ],
    updatedAt: now,
    approval: voice.approval.status === "approved" ? voice.approval : { status: "pending_review", by: null, at: null },
  });
}
