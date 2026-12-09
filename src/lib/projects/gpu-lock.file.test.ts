import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { holdGpu, releaseGpu } from "./gpu-lock";

const dir = mkdtempSync(path.join(os.tmpdir(), "studio-gpu-lock-"));
const file = path.join(dir, "gpu.lock");

function arm() {
  process.env.STUDIO_GPU_LOCK = file;
  process.env.STUDIO_GPU_LOCK_ASSUME_QUEUE = "idle";
}

afterEach(() => {
  releaseGpu("generate demo/s1");
  releaseGpu("job-a");
  if (existsSync(file)) rmSync(file);
  delete process.env.STUDIO_GPU_LOCK;
  delete process.env.STUDIO_GPU_LOCK_ASSUME_QUEUE;
});

describe("shared GPU lock file", () => {
  it("a dead owner's lock is taken, and a live owner's lock is not", () => {
    arm();
    writeFileSync(file, JSON.stringify({ owner: "ghost", pid: 2147483646, startedAt: "2000-01-01T00:00:00.0000000Z", at: "2000-01-01T00:00:00.000Z" }));
    const release = holdGpu("generate demo/s1");
    const held = JSON.parse(readFileSync(file, "utf8")) as { owner: string; pid: number; startedAt: string };
    expect(held.owner).toBe("generate demo/s1");
    expect(held.pid).toBe(process.pid);
    releaseGpu("someone-else");
    expect(existsSync(file)).toBe(true);
    expect(JSON.parse(readFileSync(file, "utf8")).owner).toBe("generate demo/s1");
    release();
    expect(existsSync(file)).toBe(false);

    writeFileSync(file, JSON.stringify({ owner: "live-other", pid: process.pid, startedAt: held.startedAt, at: new Date().toISOString() }));
    expect(() => holdGpu("generate demo/s1")).toThrow(/GPU is busy \(live-other\)/);
    expect(JSON.parse(readFileSync(file, "utf8")).owner).toBe("live-other");
  });

  it("a dead owner is left in place while ComfyUI still has work", () => {
    arm();
    process.env.STUDIO_GPU_LOCK_ASSUME_QUEUE = "busy";
    writeFileSync(file, JSON.stringify({ owner: "ghost", pid: 2147483646, startedAt: "2000-01-01T00:00:00.0000000Z", at: "2000-01-01T00:00:00.000Z" }));
    expect(() => holdGpu("generate demo/s1")).toThrow(/still has a job/);
    expect(JSON.parse(readFileSync(file, "utf8")).owner).toBe("ghost");
  });

  it("two processes cannot hold the lock together", async () => {
    const a = probe("job-a", "2000");
    await new Promise((r) => setTimeout(r, 1200));
    const b = await probe("job-b", "200");
    const aCode = await a;
    expect([aCode.code, b.code].sort(), `${aCode.err}\n${b.err}`).toEqual([0, 1]);
    const again = await probe("job-b", "50");
    expect(again.code, again.err).toBe(0);
    expect(existsSync(file)).toBe(false);
  }, 30_000);
});

function probe(owner: string, ms: string): Promise<{ code: number; err: string }> {
  arm();
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs"), "src/lib/projects/gpu-lock.probe.ts", owner, ms], {
      cwd: process.cwd(),
      env: { ...process.env, STUDIO_GPU_LOCK: file, STUDIO_GPU_LOCK_ASSUME_QUEUE: "idle", VITEST: "" },
      windowsHide: true,
    });
    let err = "";
    child.stderr.on("data", (chunk) => { err += String(chunk); });
    child.on("exit", (code) => resolve({ code: code ?? 1, err }));
    child.on("error", (error) => resolve({ code: 1, err: error.message }));
  });
}
