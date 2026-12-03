/**
 * Clip QA for painted text: video models sometimes draw gibberish letters
 * (fake captions, shirt prints). Up to ten frames per clip (1.5 per second) go through RapidOCR
 * (Apache-2.0, ONNX, CPU) in the local recognizer venv; any confident run of
 * three or more letters fails the clip, which is marked rejected with the words
 * found so it is remade instead of approved.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { decide } from "@/lib/quality/approval";
import { asrRoot } from "@/lib/voices/asr";
import { resolveFfmpeg } from "@/lib/editor/media";
import { buildEdl } from "@/lib/editor/edl";
import { SHOT_TAKE_PIN } from "./refs";
import type { Project, Shot } from "./schema";
import { readProject, writeProject } from "./store";

const py = () => path.join(asrRoot(), "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");

const SCRIPT = `import sys, json, subprocess, tempfile, os
from rapidocr_onnxruntime import RapidOCR
ff, video = sys.argv[1], sys.argv[2]
d = tempfile.mkdtemp()
subprocess.run([ff, "-v", "error", "-i", video, "-vf", "fps=1.5,scale=720:-2", "-frames:v", "10", os.path.join(d, "f%02d.png")], check=False)
ocr = RapidOCR()
found = []
for f in sorted(os.listdir(d)):
    res, _ = ocr(os.path.join(d, f))
    for box, text, conf in (res or []):
        if float(conf) >= 0.6 and sum(c.isalpha() for c in text) >= 3:
            found.append({"frame": f, "text": text, "conf": round(float(conf), 2)})
print(json.dumps({"found": found}))
`;

export function ocrAvailable(): boolean {
  return existsSync(py()) && process.env.STUDIO_OCR !== "false";
}

export async function textInVideo(file: string, timeoutMs = 120_000): Promise<string[]> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "studio-ocr-"));
  const script = path.join(dir, "ocr.py");
  await writeFile(script, SCRIPT, "utf8");
  return new Promise((resolve, reject) => {
    const child = spawn(py(), [script, resolveFfmpeg().path, file], { windowsHide: true, env: { ...process.env, PYTHONUTF8: "1" } });
    let out = "";
    let err = "";
    const timer = setTimeout(() => { child.kill(); reject(new Error("text check timed out")); }, timeoutMs);
    child.stdout.on("data", (c) => (out += String(c)));
    child.stderr.on("data", (c) => (err += String(c)));
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`text check failed: ${err.slice(-300)}`));
      try { resolve(((JSON.parse(out.trim().split("\n").at(-1) ?? "{}") as { found?: { text: string }[] }).found ?? []).map((x) => x.text)); } catch { reject(new Error("text check gave no result")); }
    });
  });
}

const currentTake = (s: Shot) => s.takes.find((t) => t.takeId === s.selectedTakeId) ?? s.takes.at(-1) ?? null;

/** Each clip shot's current video file, as the editor resolves it. */
export async function clipFiles(p: Project): Promise<Map<string, string>> {
  // only shots that have a clip: the edit of a half-made project must not stop the check
  const edl = await buildEdl({ ...p, shots: p.shots.filter((s) => (s.technique !== "talking" && s.technique !== "broll-i2v") || s.selectedTakeId) });
  const out = new Map<string, string>();
  for (const c of edl.cuts) if (!c.isImage && (c.technique === "talking" || c.technique === "broll-i2v") && !out.has(c.shotId)) out.set(c.shotId, c.path);
  return out;
}

/** Check every talking/B-roll clip's current take; reject the ones with painted text. */
export async function checkClipsForText(projectId: string, find: (file: string) => Promise<string[]> = textInVideo, files: (p: Project) => Promise<Map<string, string>> = clipFiles): Promise<{ clean: string[]; withText: { shotId: string; text: string[] }[] }> {
  const p = await readProject(projectId);
  const clean: string[] = [];
  const withText: { shotId: string; text: string[] }[] = [];
  let shots = p.shots;
  for (const [shotId, file] of await files(p)) {
    const s = p.shots.find((x) => x.id === shotId)!;
    const take = currentTake(s);
    const text = await find(file);
    if (!text.length) { clean.push(shotId); continue; }
    withText.push({ shotId, text });
    const at = new Date().toISOString();
    shots = shots.map((x) => (x.id === shotId ? { ...x, approval: decide({ decision: "reject", by: "Studio auto-check", notes: `Painted text found in the clip by OCR: ${text.slice(0, 4).join(" / ")}. Remake it.`, pins: { [SHOT_TAKE_PIN]: take?.sha256 ?? "" }, at }) } : x));
  }
  if (withText.length) await writeProject({ ...p, shots, history: [...p.history, { at: new Date().toISOString(), event: "clip_text_check", detail: withText.map((w) => `${w.shotId}: ${w.text.join(" / ")}`).join("; ") }] });
  return { clean, withText };
}
