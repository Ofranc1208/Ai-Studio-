import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { RecipeManifest } from "@/lib/comfy/types";
import { describeGeneration } from "./resolve";
import { readHistoryJob, readRecord, recordCompletion, recordSubmission } from "./store";

const ID = "11111111-2222-3333-4444-555555555555";
const graph = {
  "1": { class_type: "LoadImage", inputs: { image: "studio/t/master.png" } },
  "8": { class_type: "TextEncodeQwenImageEditPlus", inputs: { prompt: "front view", image1: ["1", 0] } },
  "13": { class_type: "KSampler", inputs: { seed: 7, steps: 30, cfg: 4, sampler_name: "euler", scheduler: "simple", denoise: 1, positive: ["8", 0], negative: ["8", 0] } },
  "15": { class_type: "SaveImage", inputs: { images: ["13", 0], filename_prefix: "studio/t/out" } },
};
const manifest = { id: "qwen-image-edit-2511-reference", version: "1.0.0", title: "Demo", fingerprint: "abc", targets: { image: { node: "1", input: "image" } } } as unknown as RecipeManifest;

let tmp: string;
const saved: Record<string, string | undefined> = {};
beforeEach(async () => {
  tmp = await mkdtemp(path.join(os.tmpdir(), "prov-"));
  for (const k of ["STUDIO_PROVENANCE_ROOT", "STUDIO_COMFY_INPUT_ROOT", "STUDIO_HISTORY_ROOT", "STUDIO_LIBRARY_ROOT"]) saved[k] = process.env[k];
  process.env.STUDIO_PROVENANCE_ROOT = path.join(tmp, "prov");
  process.env.STUDIO_COMFY_INPUT_ROOT = path.join(tmp, "input");
  process.env.STUDIO_HISTORY_ROOT = path.join(tmp, "history");
  process.env.STUDIO_LIBRARY_ROOT = path.join(tmp, "lib");
  await mkdir(path.join(tmp, "input", "studio", "t"), { recursive: true });
  await writeFile(path.join(tmp, "input", "studio", "t", "master.png"), "PNGDATA");
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
});

describe("generation records", () => {
  it("records the graph and a permanent copy of each reference at submit time, then the output", async () => {
    await recordSubmission(ID, graph, { kind: "actor-angle", label: "Angle: front", manifest });
    const rec = await readRecord(ID);
    expect(rec?.graph).toEqual(graph);
    expect(rec?.recipe).toMatchObject({ id: "qwen-image-edit-2511-reference", version: "1.0.0" });
    expect(rec?.inputs[0]).toMatchObject({ nodeId: "1", ref: "studio/t/master.png", role: expect.stringContaining("Identity master") });
    expect(rec?.inputs[0]?.stored).toMatch(/^[0-9a-f]{64}\.png$/);
    expect(await readFile(path.join(tmp, "prov", "inputs", rec!.inputs[0]!.stored!), "utf8")).toBe("PNGDATA");
    await recordCompletion(ID, { nodeId: "15", file: "out_00001_.png", subfolder: "studio/t", sha256: "f" }, 1234);
    expect((await readRecord(ID))?.outputs[0]).toMatchObject({ file: "out_00001_.png" });
  });

  it("describes a recorded job: summary, recipe and reference roles", async () => {
    await recordSubmission(ID, graph, { kind: "actor-angle", label: "Angle: front", manifest });
    const v = await describeGeneration({ promptId: ID });
    expect(v.found && v.source).toBe("recorded");
    if (!v.found) return;
    expect(v.summary).toMatchObject({ seed: 7, steps: 30, positive: "front view" });
    expect(v.references[0]).toMatchObject({ available: true, role: expect.stringContaining("Identity master") });
  });

  it("never throws when the reference file is gone", async () => {
    await recordSubmission(ID, { ...graph, "1": { class_type: "LoadImage", inputs: { image: "studio/t/gone.png" } } }, { kind: "other", label: "x" });
    expect((await readRecord(ID))?.inputs[0]?.stored).toBeNull();
  });

  it("rejects ids that are not prompt ids", async () => {
    await recordSubmission("../evil", graph, { kind: "other", label: "x" });
    expect(await readRecord("../evil")).toBeNull();
  });

  it("falls back to preserved ComfyUI history for older jobs", async () => {
    await mkdir(path.join(tmp, "history", "jobs"), { recursive: true });
    await writeFile(path.join(tmp, "history", "jobs", `${ID}.json`), JSON.stringify({ promptId: ID, savedAt: "2026-12-01T00:00:00Z", raw: { prompt: [1, ID, graph, { client_id: "c" }, ["15"]], outputs: { "15": { images: [{ filename: "o_00001_.png", subfolder: "studio/t", type: "output" }] } } } }));
    const job = await readHistoryJob(ID);
    expect(job?.graph).toEqual(graph);
    expect(job?.outputs[0]).toMatchObject({ filename: "o_00001_.png" });
    const v = await describeGeneration({ promptId: ID });
    expect(v.found && v.source).toBe("comfy-history");
  });

  it("says so when nothing was recorded", async () => {
    expect(await describeGeneration({ promptId: ID })).toMatchObject({ found: false });
  });
});