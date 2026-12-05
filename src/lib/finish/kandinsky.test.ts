import { readFile, writeFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { claimGpu, gpuOwner, releaseGpu } from "@/lib/projects/gpu-lock";
import { assertQueueIdle } from "@/lib/recipes/preflight";
import { finishScene, finishedItems } from "@/lib/scenes/finish";
import { readScene, sceneFile } from "@/lib/scenes/store";
import { png, seedActor, seedScene, useTempLibrary } from "@/lib/testing/library-fixture";
import { assertGpuReady, FINISH_GPU_OWNER, finishOutputName, parsePyResult, type FinishDeps, type Runner } from "./kandinsky";

const idle = { queue: async () => ({ queue_running: [], queue_pending: [] }), freeVramMiB: async () => 30_000 };

/** Fake side-venv run: writes a 2x PNG where the script would, prints RESULT like the script. */
const fakeRun = (seen?: string[][]): Runner => async (args) => {
  seen?.push(args);
  const out = args[args.indexOf("--output") + 1]!;
  await writeFile(out, png(2176, 3840, "k2x"));
  return `noise\nRESULT ${JSON.stringify({ input_size: [1088, 1920], output_size: [2176, 3840], load_seconds: 3.7, seconds: 6.5, peak_vram_mib: 16800, baseline_vram_mib: 2000 })}\n`;
};

describe("Kandinsky finish: naming, readiness, result parsing", () => {
  it("names outputs <name>_k2x.png, _k2x_c2.png, then _v2 and never reuses a name", async () => {
    const taken = new Set<string>();
    const exists = async (p: string) => taken.has(p.replace(/\\/g, "/").split("/").pop()!);
    expect(await finishOutputName("/d", "/d/scene_v3.png", 0, exists)).toBe("scene_v3_k2x.png");
    expect(await finishOutputName("/d", "/d/scene_v3.png", 2, exists)).toBe("scene_v3_k2x_c2.png");
    taken.add("scene_v3_k2x.png");
    expect(await finishOutputName("/d", "/d/scene_v3.png", 0, exists)).toBe("scene_v3_k2x_v2.png");
    taken.add("scene_v3_k2x_v2.png.json");
    expect(await finishOutputName("/d", "/d/scene_v3.png", 0, exists)).toBe("scene_v3_k2x_v3.png");
  });

  it("refuses while ComfyUI has a queued job or VRAM is short; an unreachable ComfyUI counts as idle", async () => {
    await expect(assertGpuReady({ ...idle, queue: async () => ({ queue_running: [1], queue_pending: [] }) })).rejects.toThrow(/ComfyUI has a job/);
    await expect(assertGpuReady({ ...idle, freeVramMiB: async () => 9000 })).rejects.toThrow(/Only 9000 MiB/);
    await expect(assertGpuReady({ ...idle, freeVramMiB: async () => null })).rejects.toThrow(/nvidia-smi/);
    await expect(assertGpuReady({ ...idle, queue: async () => { throw new Error("down"); } })).resolves.toEqual({ freeVramMiB: 30_000 });
  });

  it("reads the last RESULT line", () => {
    expect(parsePyResult("a\nRESULT {\"seconds\":1}\n").seconds).toBe(1);
    expect(() => parsePyResult("crash")).toThrow(/no result/);
  });

  it("while a finish holds the GPU, recipe preflight refuses new ComfyUI jobs", async () => {
    claimGpu(FINISH_GPU_OWNER);
    try {
      await expect(assertQueueIdle()).rejects.toThrow(/GPU is busy \(finish/);
    } finally {
      releaseGpu(FINISH_GPU_OWNER);
    }
  });
});

describe("finishScene", () => {
  useTempLibrary();

  it("writes a new 2x file + provenance, records it on the scene, leaves the still and its approval alone", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    const before = await readScene("t1");
    const stillBytes = await readFile(sceneFile("t1", before.image.file));
    const seen: string[][] = [];
    const deps: FinishDeps = { probe: idle, run: fakeRun(seen), now: () => new Date("2026-12-04T12:00:00Z") };

    const { scene, finish } = await finishScene("t1", 0, deps);
    expect(seen[0]).toEqual(expect.arrayContaining(["--scale", "2", "--creativity", "0"]));
    expect(finish).toMatchObject({ step: "kandinsky-2x", modelId: "kandinsky-imagesr-2.0", license: "MIT", sourceVersion: 1, output: { file: "scene_v1_k2x.png", width: 2176, height: 3840 }, settings: { scale: 2, creativity: 0 } });
    expect(finish.source.sha256).toBe(before.image.sha256);
    expect(scene.image).toEqual(before.image);
    expect(scene.approval.status).toBe("approved");
    expect(await readFile(sceneFile("t1", before.image.file))).toEqual(stillBytes);
    const side = JSON.parse(await readFile(sceneFile("t1", "scene_v1_k2x.png.json"), "utf8"));
    expect(side).toMatchObject({ schema: "studio.finish.v1", license: "MIT", source: { file: before.image.file }, peakVramMiB: 16800 });
    expect(gpuOwner()).toBeNull();

    const again = await finishScene("t1", 2, deps);
    expect(again.finish.output.file).toBe("scene_v1_k2x_c2.png");
    expect(finishedItems(again.scene.finishes).map((f) => f.file)).toEqual(["scene_v1_k2x.png", "scene_v1_k2x_c2.png"]);
  });

  it("releases the GPU and records nothing when the run fails", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    await expect(finishScene("t1", 0, { probe: idle, run: async () => { throw new Error("boom"); } })).rejects.toThrow("boom");
    expect(gpuOwner()).toBeNull();
    expect((await readScene("t1")).finishes).toEqual([]);
  });

  it("does not start when another GPU queue holds the lock", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("t1", "a1", { approve: true });
    claimGpu("storyboard p1");
    try {
      await expect(finishScene("t1", 0, { probe: idle, run: fakeRun() })).rejects.toThrow(/GPU is busy \(storyboard p1\)/);
    } finally {
      releaseGpu("storyboard p1");
    }
  });
});
