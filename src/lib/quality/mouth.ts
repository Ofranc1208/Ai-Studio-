/**
 * Automatic mouth-movement check for talking takes (scripts/quality/mouth_motion.py:
 * PyAV + numpy in the ComfyUI Python, no face model). It flags a take whose mouth
 * barely moves; it never approves anything. Owner review stays the gate.
 */
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { appRoot } from "@/lib/storage/roots";
import { validatorPython } from "./validator";

export type MouthCheck = { verdict: "ok" | "flag"; score: number; threshold: number; block?: number[]; grid?: number[]; reason?: string };

/** Calibrated on six LTX-2.5 A2V samples (36-110) and frozen copies (< 0.1). */
export const MOUTH_THRESHOLD = 15;

export function mouthNote(m: MouthCheck | null): string {
  if (!m) return "mouth check: not run";
  return m.verdict === "ok" ? `mouth check: ok (${m.score})` : `mouth check: FLAG, mouth barely moves (${m.score} < ${m.threshold})`;
}

/** Runs the check and writes the report next to the clip. Resolves null when the check cannot run (never blocks a take). */
export async function checkMouth(clipPath: string, reportPath: string, threshold = MOUTH_THRESHOLD): Promise<MouthCheck | null> {
  const script = path.join(appRoot(), "scripts", "quality", "mouth_motion.py");
  const ok = await new Promise<boolean>((resolve) => {
    const child = spawn(validatorPython(), [script, "--clip", clipPath, "--out", reportPath, "--threshold", String(threshold)], { windowsHide: true, env: { ...process.env, PYTHONUTF8: "1" } });
    const timer = setTimeout(() => { child.kill(); resolve(false); }, 120_000);
    child.on("error", () => { clearTimeout(timer); resolve(false); });
    child.on("close", (code) => { clearTimeout(timer); resolve(code === 0); });
  });
  if (!ok) return null;
  try {
    return JSON.parse(await readFile(reportPath, "utf8")) as MouthCheck;
  } catch {
    return null;
  }
}
