/** Runs scripts/quality/validate_av.py (PyAV + numpy) and applies the technical gate. */
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { appRoot, comfyDesktopRoot } from "@/lib/storage/roots";
import type { TechnicalReport } from "./gates";

export function validatorPython(): string {
  return (
    process.env.STUDIO_VALIDATOR_PYTHON?.trim() ||
    path.join(comfyDesktopRoot(), "ComfyUI-Installs", "ComfyUI", "standalone-env", "python.exe")
  );
}

export async function measureClip(input: { clipPath: string; sourceWav: string; trimS: number; reportPath: string }): Promise<TechnicalReport> {
  const script = path.join(appRoot(), "scripts", "quality", "validate_av.py");
  const args = [script, "--clip", input.clipPath, "--source", input.sourceWav, "--trim", String(input.trimS), "--out", input.reportPath];
  await new Promise<void>((resolve, reject) => {
    const child = spawn(validatorPython(), args, { windowsHide: true, env: { ...process.env, PYTHONUTF8: "1" } });
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new StudioError("timeout", "Technical validation timed out."));
    }, 180_000);
    child.stderr.on("data", (c) => (stderr += String(c)));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(new StudioError("unknown", `Could not start the validator: ${e.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new StudioError("unknown", `Validator exited ${code}: ${stderr.slice(-600)}`));
    });
  });
  return JSON.parse(await readFile(input.reportPath, "utf8")) as TechnicalReport;
}
