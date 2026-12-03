/**
 * Qwen3-TTS 1.7B designed voices (local, Apache-2.0).
 *
 * A designed profile gets its identity from a reference take made once with
 * Qwen3-TTS-12Hz-1.7B-VoiceDesign from a written description (age, gender,
 * timbre, pace, accent). Every later line is spoken by Qwen3-TTS-12Hz-1.7B-Base
 * cloning that reference (ICL prompt), so the voice stays the same across lines.
 * Script: scripts/tts/qwen3_tts_designed.py, run in the isolated runtime venv.
 */
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { appRoot } from "@/lib/storage/roots";
import type { SynthesisRequest, SynthesisResult, VoiceEngine } from "./engine-types";
import { runPython } from "./qwen3-engine";

export const QWEN3_DESIGN_MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign";
export const QWEN3_CLONE_MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-Base";
/** The only speaker id: the voice itself lives in the profile's reference take. */
export const DESIGNED_SPEAKER = "designed";

function script(): string {
  return path.join(appRoot(), "scripts", "tts", "qwen3_tts_designed.py");
}

function device(): string {
  return process.env.STUDIO_TTS_DEVICE?.trim() || "cuda:0";
}

async function run(request: Record<string, unknown>, outputPath: string): Promise<Record<string, unknown>> {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "studio-tts-"));
  const requestPath = path.join(tmp, "request.json");
  await writeFile(requestPath, JSON.stringify({ ...request, device: device() }), "utf8");
  const stdout = await runPython([script(), "--request", requestPath, "--output", outputPath], 20 * 60_000);
  try {
    return JSON.parse(stdout.trim().split("\n").at(-1) || "{}") as Record<string, unknown>;
  } catch {
    return { raw: stdout.slice(0, 500) };
  }
}

/** Render a brand-new voice from a description (VoiceDesign). Used to make a profile's reference take. */
export async function designVoiceTake(input: { text: string; instruct: string; language: string; seed: number; outputPath: string }): Promise<SynthesisResult> {
  if (!input.instruct.trim()) throw new StudioError("validation", "Describe the voice (age, gender, timbre, pace, accent) to design it.");
  const meta = await run({ mode: "design", text: input.text, instruct: input.instruct, language: input.language, seed: input.seed }, input.outputPath);
  if (meta.mode !== "design") throw new StudioError("unknown", "Voice design did not report its mode; refusing the take.");
  return { sampleRate: Number(meta.sample_rate ?? 0), engineMeta: meta };
}

export const QWEN3_DESIGNED: VoiceEngine = {
  id: "qwen3-tts-1.7b-designed",
  model: QWEN3_CLONE_MODEL,
  license: "Apache-2.0",
  local: true,
  speakers: [
    { id: DESIGNED_SPEAKER, description: "Designed voice: cloned from this profile's VoiceDesign reference take", nativeLanguage: "English", presentation: "any" },
  ],
  async synthesize(req: SynthesisRequest): Promise<SynthesisResult> {
    if (!req.reference) {
      throw new StudioError("validation", "This designed voice has no reference take yet. Design the voice (or set an approved take as its reference) first.");
    }
    const meta = await run(
      { mode: "clone", text: req.text, language: req.language, seed: req.seed, ref_audio: req.reference.audioPath, ref_text: req.reference.text },
      req.outputPath,
    );
    if (meta.mode !== "clone") throw new StudioError("unknown", "Designed-voice engine did not report clone mode; refusing silent substitution.");
    return { sampleRate: Number(meta.sample_rate ?? 0), engineMeta: meta };
  },
};
