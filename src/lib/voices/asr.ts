/**
 * Local speech recognizer for the voice checks: faster-whisper (MIT) with the
 * small.en model (MIT), in its own venv under runtimes/asr. Runs on the CPU so
 * it never competes with a GPU job. Free and offline.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ttsRuntimeRoot } from "@/lib/storage/roots";

export const ASR_MODEL = "faster-whisper small.en (MIT)";

export function asrRoot(): string {
  return process.env.STUDIO_ASR_ROOT?.trim() || path.join(path.dirname(ttsRuntimeRoot()), "asr");
}
const pythonBin = () => path.join(asrRoot(), "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const modelDir = () => path.join(asrRoot(), "models", "small.en");

export function asrAvailable(): boolean {
  return process.env.STUDIO_ASR !== "false" && existsSync(pythonBin()) && existsSync(path.join(modelDir(), "model.bin"));
}

const SCRIPT = `import sys, json, wave
import numpy as np
from faster_whisper import WhisperModel
w = wave.open(sys.argv[2]); sr = w.getframerate(); ch = w.getnchannels(); sw = w.getsampwidth()
x = np.frombuffer(w.readframes(w.getnframes()), dtype={2: np.int16, 4: np.int32}[sw]).astype(np.float32) / (32768.0 if sw == 2 else 2147483648.0)
if ch > 1: x = x.reshape(-1, ch).mean(axis=1)
t = np.arange(0, len(x) / sr, 1 / 16000)
a = np.interp(t, np.arange(len(x)) / sr, x).astype(np.float32)
m = WhisperModel(sys.argv[1], device="cpu", compute_type="int8")
segs, _ = m.transcribe(a, language="en", beam_size=5, word_timestamps=True, initial_prompt=sys.argv[3] if len(sys.argv) > 3 else None)
segs = list(segs)
words = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in (s.words or [])]
print(json.dumps({"text": " ".join(s.text.strip() for s in segs), "words": words}))
`;

export type HeardWord = { w: string; s: number; e: number };

/** Transcribe one WAV. `hint` (e.g. brand names) helps spelling; it is not the line itself. */
export async function transcribe(file: string, hint = "", timeoutMs = 120_000): Promise<string> {
  return (await transcribeWords(file, hint, timeoutMs)).text;
}

/** Transcript plus per-word start/end seconds (for captions and phrase-boundary cuts). */
export async function transcribeWords(file: string, hint = "", timeoutMs = 120_000): Promise<{ text: string; words: HeardWord[] }> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "studio-asr-"));
  const script = path.join(dir, "asr.py");
  await writeFile(script, SCRIPT, "utf8");
  return new Promise((resolve, reject) => {
    const child = spawn(pythonBin(), [script, modelDir(), file, ...(hint ? [hint] : [])], { windowsHide: true, env: { ...process.env, PYTHONUTF8: "1", HF_HUB_OFFLINE: "1" } });
    let out = "";
    let err = "";
    const timer = setTimeout(() => { child.kill(); reject(new Error("speech recognizer timed out")); }, timeoutMs);
    child.stdout.on("data", (c) => (out += String(c)));
    child.stderr.on("data", (c) => (err += String(c)));
    child.on("error", (e) => { clearTimeout(timer); reject(e); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`speech recognizer failed: ${err.slice(-300)}`));
      try {
        const j = JSON.parse(out.trim().split("\n").at(-1) ?? "{}") as { text?: string; words?: HeardWord[] };
        resolve({ text: String(j.text ?? ""), words: j.words ?? [] });
      } catch { reject(new Error("speech recognizer gave no result")); }
    });
  });
}
