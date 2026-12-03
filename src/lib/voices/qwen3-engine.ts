/** Qwen3-TTS CustomVoice engine: runs runtimes/qwen3-tts/generate.py in its isolated venv. */
import { spawn } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { ttsRuntimeRoot } from "@/lib/storage/roots";
import type { SynthesisRequest, SynthesisResult, VoiceEngine } from "./engine-types";

import { QWEN3_SPEAKERS, QWEN3_TTS_MODEL } from "./qwen3-speakers";

export { QWEN3_SPEAKERS, QWEN3_TTS_MODEL };

function pythonBin(): string {
  return process.env.STUDIO_TTS_PYTHON?.trim() || path.join(ttsRuntimeRoot(), "venv", "Scripts", "python.exe");
}

export function runPython(args: string[], timeoutMs: number): Promise<string> {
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
