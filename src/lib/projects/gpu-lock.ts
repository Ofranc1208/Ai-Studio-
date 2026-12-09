/**
 * One GPU job at a time. The in-process flag stops two queues inside one
 * server. The lock file stops a second process, including the cinema runner.
 * Both use `<temp>/mm-decision/gpu.lock` unless STUDIO_GPU_LOCK names
 * another file. Tests leave the file alone unless they set that variable.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, openSync, readFileSync, unlinkSync, writeSync, closeSync, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { StudioError } from "@/lib/comfy/errors";

type Lock = { owner: string | null };
type FileLock = { owner: string; pid: number; startedAt: string; at: string };

const g = globalThis as unknown as { __studioGpuLock?: Lock };
const lock: Lock = (g.__studioGpuLock ??= { owner: null });

const DEFAULT_LOCK = path.join(os.tmpdir(), "mm-decision", "gpu.lock");

/** The shared lock file, or null when this process must not touch it (unit tests). */
export function gpuLockFile(): string | null {
  if (process.env.STUDIO_GPU_LOCK === "off") return null;
  if (process.env.STUDIO_GPU_LOCK) return process.env.STUDIO_GPU_LOCK;
  if (process.env.VITEST) return null;
  return DEFAULT_LOCK;
}

export function gpuOwner(): string | null {
  return lock.owner;
}

function processStartedAt(pid: number): string | null {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  try {
    const out = execFileSync(
      "powershell.exe",
      ["-NoProfile", "-Command", `(Get-Process -Id ${pid} -ErrorAction Stop).StartTime.ToUniversalTime().ToString('o')`],
      { encoding: "utf8", timeout: 8000, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    return out || null;
  } catch {
    return null;
  }
}

function sameInstant(a: string, b: string): boolean {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  return Number.isFinite(ta) && ta === tb;
}

function readFileLock(file: string): FileLock | null {
  try {
    const rec = JSON.parse(readFileSync(file, "utf8")) as FileLock;
    if (!rec || typeof rec.owner !== "string" || typeof rec.pid !== "number" || typeof rec.startedAt !== "string") return null;
    return rec;
  } catch {
    return null;
  }
}

/** A lock is live only when that pid still exists and was created at the recorded instant. */
export function fileLockIsLive(rec: FileLock): boolean {
  const started = processStartedAt(rec.pid);
  return started !== null && sameInstant(started, rec.startedAt);
}

/** True when ComfyUI still has work. A dead Studio process must not be cleared while that work runs. */
function comfyHasWork(): boolean {
  if (process.env.STUDIO_GPU_LOCK_ASSUME_QUEUE === "busy") return true;
  if (process.env.STUDIO_GPU_LOCK_ASSUME_QUEUE === "idle") return false;
  try {
    const out = execFileSync("curl.exe", ["-fsS", "--max-time", "2", "http://127.0.0.1:8188/queue"], { encoding: "utf8", timeout: 4000, windowsHide: true });
    const q = JSON.parse(out) as { queue_running?: unknown[]; queue_pending?: unknown[] };
    return (q.queue_running?.length ?? 0) + (q.queue_pending?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

function acquireFile(owner: string): void {
  const file = gpuLockFile();
  if (!file) return;
  mkdirSync(path.dirname(file), { recursive: true });
  const startedAt = processStartedAt(process.pid);
  if (!startedAt) throw new StudioError("unknown", "The GPU lock could not read this process start time.");
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = openSync(file, "wx");
      try {
        writeSync(fd, JSON.stringify({ owner, pid: process.pid, startedAt, at: new Date().toISOString() }));
      } finally {
        closeSync(fd);
      }
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw error;
      const rec = readFileLock(file);
      if (rec && rec.pid === process.pid && sameInstant(rec.startedAt, startedAt)) {
        if (rec.owner === owner) return;
        throw new StudioError("validation", `The GPU is busy (${rec.owner}); one GPU job at a time.`);
      }
      if (rec && fileLockIsLive(rec)) throw new StudioError("validation", `The GPU is busy (${rec.owner}); one GPU job at a time.`);
      if (comfyHasWork()) throw new StudioError("validation", "ComfyUI still has a job in the queue. This studio runs one GPU job at a time.");
      if (existsSync(file)) unlinkSync(file);
    }
  }
  throw new StudioError("validation", "The GPU lock could not be acquired.");
}

function releaseFile(owner: string): void {
  const file = gpuLockFile();
  if (!file || !existsSync(file)) return;
  const rec = readFileLock(file);
  const startedAt = processStartedAt(process.pid);
  if (!rec || !startedAt || rec.pid !== process.pid || rec.owner !== owner || !sameInstant(rec.startedAt, startedAt)) return;
  unlinkSync(file);
}

/** Claim the GPU for a queue; throws when another queue holds it. */
export function claimGpu(owner: string): void {
  if (lock.owner && lock.owner !== owner) throw new StudioError("validation", `The GPU is busy (${lock.owner}); one GPU job at a time.`);
  if (!lock.owner) acquireFile(owner);
  lock.owner = owner;
}

const QUEUE = /^(storyboard|clips|voices) /;
const DIRECT = /^(generate|angle|portrait|ugc|pack) /;

/**
 * Hold the one GPU lock for a single generation. The first caller claims it and
 * receives the release. A shot running inside a queue that already holds the
 * lock, or a talking clip running inside that shot, does not take a second
 * lock. Any other caller is refused.
 */
export function holdGpu(owner: string): () => void {
  const cur = lock.owner;
  if (!cur) {
    acquireFile(owner);
    lock.owner = owner;
    return () => releaseGpu(owner);
  }
  if (cur === owner) return () => {};
  if (QUEUE.test(cur) && DIRECT.test(owner)) return () => {};
  if (DIRECT.test(cur) && (owner.startsWith("ugc ") || owner.startsWith("pack "))) return () => {};
  throw new StudioError("validation", `The GPU is busy (${cur}); one GPU job at a time.`);
}

export function releaseGpu(owner: string): void {
  if (lock.owner === owner) {
    lock.owner = null;
    releaseFile(owner);
  }
}
