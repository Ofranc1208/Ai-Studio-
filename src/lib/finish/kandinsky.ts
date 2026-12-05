/**
 * Optional finishing step "Finish: Kandinsky 2x" (owner-approved 2026-12-04,
 * docs/07-research/UPSCALE_AND_CUTOUT_RESEARCH.md §12): Kandinsky ImageSR 2.0
 * (MIT), x2, creativity 0 by default (2 offered for soft sources).
 *
 * Runs scripts/kandinsky_finish.py in the SIDE venv (never ComfyUI's env).
 * One GPU job at a time: holds the studio GPU lock (storyboard/clip/voice
 * queues refuse while it runs; recipe preflight refuses new ComfyUI jobs too),
 * and refuses to start while ComfyUI has any job queued or too little VRAM is
 * free. Writes a NEW file `<name>_k2x.png` (`_k2x_c2` for creativity 2, `_v2`…
 * if taken) next to the source plus a `.json` provenance sidecar. Never
 * overwrites anything.
 */
import { spawn } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fetchQueue } from "@/lib/comfy/client";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 } from "@/lib/media/hash";
import { readImageSize } from "@/lib/media/image";
import { getModel } from "@/lib/models/registry";
import { claimGpu, releaseGpu } from "@/lib/projects/gpu-lock";
import { assertLicensed } from "@/lib/recipes/preflight";
import { writeBufferExclusive } from "@/lib/storage/atomic";

export const FINISH_MODEL_ID = "kandinsky-imagesr-2.0";
export const FINISH_GPU_OWNER = "finish: Kandinsky 2x";
export type Creativity = 0 | 2;

const SIDE_ROOT = String.raw`D:\AI-Movie-Studio\_experiments\upscale-cutout-eval`;
/** Free VRAM needed before starting: ~14.7 GiB measured peak for the pipeline plus margin. */
export const MIN_FREE_VRAM_MIB = 17_000;

/** Plain string join so the bundler does not try to trace the side venv as an app asset. */
const winJoin = (...parts: string[]) => parts.join("\\");

export function finishPython(): string {
  return process.env.STUDIO_KANDINSKY_PYTHON?.trim() || winJoin(SIDE_ROOT, "venv-imagesr", "Scripts", "python.exe");
}
export function finishModelDir(): string {
  return process.env.STUDIO_KANDINSKY_MODEL_DIR?.trim() || winJoin(SIDE_ROOT, "models", "Kandinsky-ImageSR-2.0");
}
function finishScript(): string {
  return path.join(process.cwd(), "scripts", "kandinsky_finish.py");
}

export type FinishSettings = { scale: 2; creativity: Creativity; tileSize: 1024; overlap: 0.25; tileBatchSize: 1; dtype: "bfloat16"; compile: false };
export const finishSettings = (creativity: Creativity): FinishSettings => ({ scale: 2, creativity, tileSize: 1024, overlap: 0.25, tileBatchSize: 1, dtype: "bfloat16", compile: false });

export type FinishRecord = {
  schema: "studio.finish.v1";
  step: "kandinsky-2x";
  model: string;
  modelId: string;
  license: string;
  licenseSource: string;
  settings: FinishSettings;
  source: { file: string; sha256: string; width: number | null; height: number | null };
  output: { file: string; sha256: string; width: number | null; height: number | null };
  seconds: number;
  loadSeconds: number;
  totalSeconds: number;
  peakVramMiB: number | null;
  baselineVramMiB: number | null;
  at: string;
};

/** `<name>_k2x.png` (creativity 0) or `<name>_k2x_c2.png`; `_v2`, `_v3`… when taken. Never an existing name. */
export async function finishOutputName(dir: string, sourceFile: string, creativity: Creativity, exists: (p: string) => Promise<boolean> = fileExists): Promise<string> {
  const stem = path.basename(sourceFile, path.extname(sourceFile));
  const base = `${stem}_k2x${creativity === 0 ? "" : `_c${creativity}`}`;
  for (let n = 1; n < 1000; n++) {
    const name = `${base}${n === 1 ? "" : `_v${n}`}.png`;
    if (!(await exists(path.join(dir, name))) && !(await exists(path.join(dir, `${name}.json`)))) return name;
  }
  throw new StudioError("validation", `Too many finished versions of ${sourceFile}.`);
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export type GpuProbe = { queue: () => Promise<{ queue_running: unknown[]; queue_pending: unknown[] }>; freeVramMiB: () => Promise<number | null> };

/** ComfyUI queue must be empty (an unreachable ComfyUI runs nothing) and enough VRAM must be free. */
export async function assertGpuReady(probe: GpuProbe = defaultProbe): Promise<{ freeVramMiB: number }> {
  const q = await probe.queue().catch(() => ({ queue_running: [], queue_pending: [] }));
  if (q.queue_running.length || q.queue_pending.length) throw new StudioError("validation", "ComfyUI has a job in its queue. Finish runs only when the GPU is idle; try again when it is done.");
  const free = await probe.freeVramMiB();
  if (free === null) throw new StudioError("validation", "Could not read free VRAM (nvidia-smi). Finish was not started.");
  if (free < MIN_FREE_VRAM_MIB) throw new StudioError("validation", `Only ${free} MiB VRAM free; Finish needs ${MIN_FREE_VRAM_MIB} MiB. Unload ComfyUI models or wait.`);
  return { freeVramMiB: free };
}

const defaultProbe: GpuProbe = {
  queue: fetchQueue,
  freeVramMiB: () =>
    new Promise((resolve) => {
      const c = spawn("nvidia-smi", ["--query-gpu=memory.free", "--format=csv,noheader,nounits"], { windowsHide: true });
      let out = "";
      c.stdout.on("data", (d) => (out += d));
      c.on("error", () => resolve(null));
      c.on("close", (code) => {
        const n = Number.parseInt(out.trim().split(/\r?\n/)[0] ?? "", 10);
        resolve(code === 0 && Number.isFinite(n) ? n : null);
      });
    }),
};

type PyResult = { input_size: [number, number]; output_size: [number, number]; load_seconds: number; seconds: number; peak_vram_mib: number | null; baseline_vram_mib: number | null };

export function parsePyResult(stdout: string): PyResult {
  const line = stdout.split(/\r?\n/).reverse().find((l) => l.startsWith("RESULT "));
  if (!line) throw new StudioError("unknown", "Kandinsky finish gave no result.");
  return JSON.parse(line.slice(7)) as PyResult;
}

export type Runner = (args: string[]) => Promise<string>;

const defaultRunner: Runner = (args) =>
  new Promise((resolve, reject) => {
    const c = spawn(finishPython(), [finishScript(), ...args], {
      windowsHide: true,
      env: { ...process.env, PYTHONUTF8: "1", HF_HUB_OFFLINE: "1", HF_HUB_DISABLE_TELEMETRY: "1" },
    });
    let out = "";
    let err = "";
    const timer = setTimeout(() => c.kill(), 10 * 60_000);
    c.stdout.on("data", (d) => (out += d));
    c.stderr.on("data", (d) => (err = (err + d).slice(-4000)));
    c.on("error", (e) => {
      clearTimeout(timer);
      reject(new StudioError("unknown", `Could not start the Kandinsky side venv: ${e.message}`));
    });
    c.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new StudioError(/out of memory/i.test(err) ? "oom" : "unknown", `Kandinsky finish failed (exit ${code}): ${err.trim().split(/\r?\n/).slice(-3).join(" ")}`));
    });
  });

export type FinishDeps = { probe?: GpuProbe; run?: Runner; now?: () => Date };

/**
 * Finish one image file. `sourcePath` is absolute; the output goes in the same
 * folder. Returns the provenance record (also written as `<output>.json`).
 */
export async function finishImageFile(sourcePath: string, creativity: Creativity = 0, deps: FinishDeps = {}): Promise<FinishRecord> {
  assertLicensed(FINISH_MODEL_ID);
  const model = getModel(FINISH_MODEL_ID)!;
  const srcBytes = await readFile(sourcePath).catch(() => {
    throw new StudioError("validation", `Source image not found: ${path.basename(sourcePath)}`);
  });
  const srcSize = readImageSize(srcBytes);
  const dir = path.dirname(sourcePath);

  claimGpu(FINISH_GPU_OWNER);
  try {
    await assertGpuReady(deps.probe);
    const outName = await finishOutputName(dir, sourcePath, creativity);
    const outPath = path.join(dir, outName);
    const t0 = Date.now();
    const stdout = await (deps.run ?? defaultRunner)(["--input", sourcePath, "--output", outPath, "--model-dir", finishModelDir(), "--scale", "2", "--creativity", String(creativity)]);
    const r = parsePyResult(stdout);
    const outBytes = await readFile(outPath);
    const outSize = readImageSize(outBytes);
    const rec: FinishRecord = {
      schema: "studio.finish.v1",
      step: "kandinsky-2x",
      model: `${model.family} ${model.version}`,
      modelId: model.id,
      license: model.license.name,
      licenseSource: model.license.source,
      settings: finishSettings(creativity),
      source: { file: path.basename(sourcePath), sha256: sha256(srcBytes), width: srcSize?.width ?? null, height: srcSize?.height ?? null },
      output: { file: outName, sha256: sha256(outBytes), width: outSize?.width ?? r.output_size[0], height: outSize?.height ?? r.output_size[1] },
      seconds: r.seconds,
      loadSeconds: r.load_seconds,
      totalSeconds: Math.round((Date.now() - t0) / 100) / 10,
      peakVramMiB: r.peak_vram_mib,
      baselineVramMiB: r.baseline_vram_mib,
      at: (deps.now ?? (() => new Date()))().toISOString(),
    };
    await writeBufferExclusive(`${outPath}.json`, Buffer.from(JSON.stringify(rec, null, 2)));
    return rec;
  } finally {
    releaseGpu(FINISH_GPU_OWNER);
  }
}
