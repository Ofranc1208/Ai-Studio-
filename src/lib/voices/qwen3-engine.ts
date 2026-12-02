/** Qwen3-TTS CustomVoice engine: runs runtimes/qwen3-tts/generate.py in its isolated venv. */
import { spawn } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { ttsRuntimeRoot } from "@/lib/storage/roots";
import type { SynthesisRequest, SynthesisResult, VoiceEngine } from "./engine";

export const QWEN3_TTS_MODEL = "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice";

/** Speaker list from the model card (Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice) and model.get_supported_speakers(). */
export const QWEN3_SPEAKERS = [
  { id: "Serena", description: "Warm, gentle young female voice", nativeLanguage: "Chinese", presentation: "female" },
  { id: "Vivian", description: "Bright young female voice", nativeLanguage: "Chinese", presentation: "female" },
  { id: "Ryan", description: "Dynamic male voice with rhythm", nativeLanguage: "English", presentation: "male" },
  { id: "Aiden", description: "Sunny American male voice", nativeLanguage: "English", presentation: "male" },
  { id: "Uncle_Fu", description: "Seasoned male voice, mellow timbre", nativeLanguage: "Chinese", presentation: "male" },
  { id: "Dylan", description: "Youthful Beijing male voice", nativeLanguage: "Chinese (Beijing)", presentation: "male" },
  { id: "Eric", description: "Lively Chengdu male voice", nativeLanguage: "Chinese (Sichuan)", presentation: "male" },
  { id: "Ono_Anna", description: "Playful Japanese female voice", nativeLanguage: "Japanese", presentation: "female" },
  { id: "Sohee", description: "Warm Korean female voice", nativeLanguage: "Korean", presentation: "female" },
] as const;

function pythonBin(): string {
  return process.env.STUDIO_TTS_PYTHON?.trim() || path.join(ttsRuntimeRoot(), "venv", "Scripts", "python.exe");
}

function runPython(args: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(pythonBin(), args, {
      cwd: ttsRuntimeRoot(),
      env: { ...process.env, HF_HOME: path.join(ttsRuntimeRoot(), "hf-cache"), HF_HUB_DISABLE_TELEMETRY: "1", PYTHONUTF8: "1" },
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new StudioError("timeout", "Qwen3-TTS generation timed out."));
    }, timeoutMs);
    child.stdout.on("data", (c) => (stdout += String(c)));
    child.stderr.on("data", (c) => (stderr += String(c)));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(new StudioError("unknown", `Could not start the isolated TTS runtime: ${e.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) reject(new StudioError("unknown", stderr.slice(-800) || stdout.slice(-800) || `TTS exited ${code}`));
      else resolve(stdout);
    });
  });
}

export const QWEN3_TTS: VoiceEngine = {
  id: "qwen3-tts-0.6b-customvoice",
  model: QWEN3_TTS_MODEL,
  license: "Apache-2.0",
  local: true,
  speakers: QWEN3_SPEAKERS,
  async synthesize(req: SynthesisRequest): Promise<SynthesisResult> {
    const tmp = await mkdtemp(path.join(os.tmpdir(), "studio-tts-"));
    const requestPath = path.join(tmp, "request.json");
    await writeFile(
      requestPath,
      JSON.stringify({ text: req.text, speaker: req.speaker, language: req.language, instruct: req.instruct, seed: req.seed, model: QWEN3_TTS_MODEL, attn_implementation: "sdpa" }),
      "utf8",
    );
    const stdout = await runPython([path.join(ttsRuntimeRoot(), "generate.py"), "--request", requestPath, "--output", req.outputPath], 10 * 60_000);
    let meta: Record<string, unknown> = {};
    try {
      meta = JSON.parse(stdout.trim().split("\n").at(-1) || "{}") as Record<string, unknown>;
    } catch {
      meta = { raw: stdout.slice(0, 500) };
    }
    if (meta.speaker !== req.speaker) {
      throw new StudioError("unknown", `TTS engine used speaker ${String(meta.speaker)} instead of ${req.speaker}; refusing silent substitution.`);
    }
    return { sampleRate: Number(meta.sample_rate ?? 0), engineMeta: meta };
  },
};
