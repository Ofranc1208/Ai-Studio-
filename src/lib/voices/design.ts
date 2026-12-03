/**
 * Designed voices: make or set the reference take that defines a designed
 * profile's identity. Changing the reference changes the profile pin, so an
 * approved profile goes back to review (see voiceProfilePin).
 */
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 as hashOf } from "@/lib/media/hash";
import { readWavInfo } from "@/lib/media/wav";
import { pendingApproval } from "@/lib/quality/approval";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { QWEN3_DESIGN_MODEL, QWEN3_DESIGNED, designVoiceTake } from "./qwen3-designed-engine";
import type { VoiceProfile, VoiceReference } from "./schema";
import { voiceDir, writeVoice } from "./store";

function assertDesigned(voice: VoiceProfile): void {
  if (voice.engine.id !== QWEN3_DESIGNED.id) throw new StudioError("validation", `Voice ${voice.id} is not a designed voice (engine ${voice.engine.id}).`);
}

function withReference(voice: VoiceProfile, reference: VoiceReference, now: string): VoiceProfile {
  return {
    ...voice,
    reference,
    characteristics: { ...voice.characteristics, instruct: reference.design?.instruct ?? voice.characteristics.instruct },
    updatedAt: now,
    approval: { status: "pending_review", by: null, at: null },
  };
}

/** Design a new voice from a description and make the result the profile's reference take. */
export async function designReference(voice: VoiceProfile, input: { text: string; instruct: string; seed?: number; language?: string }): Promise<VoiceProfile> {
  assertDesigned(voice);
  const text = input.text.trim();
  const instruct = input.instruct.trim();
  if (!text) throw new StudioError("validation", "A line to speak is required.");
  const language = input.language?.trim() || voice.characteristics.language;
  const seed = input.seed ?? Math.floor(Math.random() * 2 ** 31);
  const dir = voiceDir(voice.id);
  await mkdir(dir, { recursive: true });
  const file = `design_${new Date().toISOString().replace(/[:.]/g, "-")}.wav`;
  const wavPath = path.join(dir, file);
  const started = Date.now();
  const result = await designVoiceTake({ text, instruct, language, seed, outputPath: wavPath });
  const bytes = await readFile(wavPath);
  const info = readWavInfo(bytes);
  if (!info) throw new StudioError("unknown", "Voice design did not produce a readable WAV.");
  const sha256 = hashOf(bytes);
  const engineMeta = { ...result.engineMeta, elapsedMs: Date.now() - started };
  const now = new Date().toISOString();
  await writeJsonAtomic(`${wavPath}.json`, {
    schema: "studio.sidecar.v1",
    file,
    created: now,
    recipe: { id: "qwen3-tts-1.7b-voicedesign" },
    inputs: { text, instruct, language, seed },
    models: [{ file: QWEN3_DESIGN_MODEL }],
    audio: { sha256, sampleRate: info.sampleRate, channels: info.channels, durationS: info.durationS },
    licence_ok_for_business: true,
    engine: engineMeta,
  });
  const designed: VoiceProfile = {
    ...voice,
    samples: [
      ...voice.samples,
      {
        file,
        text,
        createdAt: now,
        engine: engineMeta,
        seed,
        sha256,
        durationS: info.durationS,
        sampleRate: info.sampleRate,
        source: { kind: "engine", provider: "qwen3-tts-1.7b-voicedesign", model: QWEN3_DESIGN_MODEL, voice: "designed", license: "Apache-2.0" },
        approval: pendingApproval(),
      },
    ],
  };
  return writeVoice(withReference(designed, { file, text, sha256, design: { model: QWEN3_DESIGN_MODEL, instruct, seed } }, now));
}

/** Use an existing take on the profile (e.g. an imported VoiceDesign render) as its reference. */
export async function setReferenceFromTake(voice: VoiceProfile, file: string, design?: { instruct: string; seed?: number; model?: string }): Promise<VoiceProfile> {
  assertDesigned(voice);
  const take = voice.samples.find((s) => s.file === path.basename(file));
  if (!take) throw new StudioError("validation", `Take "${file}" is not on voice profile ${voice.id}.`);
  const bytes = await readFile(path.join(voiceDir(voice.id), take.file)).catch(() => null);
  if (!bytes) throw new StudioError("validation", `Take ${take.file} is missing on disk.`);
  const sha256 = hashOf(bytes);
  if (take.sha256 && take.sha256 !== sha256) throw new StudioError("validation", `Take ${take.file} changed after it was recorded.`);
  const reference: VoiceReference = {
    file: take.file,
    text: take.text,
    sha256,
    ...(design ? { design: { model: design.model ?? QWEN3_DESIGN_MODEL, instruct: design.instruct.trim(), ...(design.seed !== undefined ? { seed: design.seed } : {}) } } : {}),
  };
  return writeVoice(withReference(voice, reference, new Date().toISOString()));
}
