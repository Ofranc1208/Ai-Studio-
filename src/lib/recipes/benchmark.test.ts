import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LTX_A2V_TWO_STAGE } from "@/lib/lipsync/ltx-a2v";
import { sha256 } from "@/lib/media/hash";
import { defaultTalkingPrompt } from "@/lib/ugc/schema";
import { recipesRoot } from "@/lib/storage/roots";
import { assertBenchmarkCurrent, listBenchmarks, loadBenchmark, loadBenchmarkGraph } from "./benchmark";
import { loadRecipe } from "./load";
import { patchWorkflow } from "./validate";

const RECIPE = "ltx-2.5-a2v-two-stage";
const B1 = "b1-cp3b-official-two-stage";

describe("LTX benchmark B1 (versioned)", () => {
  it("is registered against the current recipe version and fingerprint", () => {
    const { manifest } = loadRecipe(RECIPE);
    const b = loadBenchmark(RECIPE, B1);
    expect(listBenchmarks(RECIPE).map((x) => x.id)).toContain(B1);
    expect(b).toMatchObject({ version: "1.0.0", defaults: { seed: 42, negative: "", aspect: "9:16" }, expected: { frames: 89, fps: 24, width: 1088, height: 1920 } });
    expect(() => assertBenchmarkCurrent(b, manifest)).not.toThrow();
  });

  it("stores the exact submitted graph, hash-verified", () => {
    const b = loadBenchmark(RECIPE, B1);
    expect(sha256(readFileSync(path.join(recipesRoot(), RECIPE, "benchmarks", B1, b.run.graphFile)))).toBe(b.run.graphSha256);
  });

  it("the app's plan with B1 defaults reproduces the submitted B1 graph node for node", () => {
    const { manifest, workflow } = loadRecipe(RECIPE);
    const b = loadBenchmark(RECIPE, B1);
    const graph = loadBenchmarkGraph(RECIPE, b) as Record<string, { class_type: string; inputs: Record<string, unknown> }>;
    const prompt = defaultTalkingPrompt("male presenter", "His");
    expect(prompt).toBe(b.run.prompt);
    const plan = LTX_A2V_TWO_STAGE.plan({
      jobTag: "b1",
      imageRef: graph["1"]!.inputs.image as string,
      audioRef: graph["2"]!.inputs.audio as string,
      audioDurationS: b.expected.audioS,
      prompt,
      negative: b.defaults.negative,
      seed: b.defaults.seed,
      aspect: b.defaults.aspect,
      filenamePrefix: graph["26"]!.inputs.filename_prefix as string,
    });
    expect(plan.expected).toMatchObject({ frames: b.expected.frames, fps: b.expected.fps, width: b.expected.width, height: b.expected.height });
    const strip = (g: Record<string, { class_type?: string; inputs?: unknown }>) =>
      Object.fromEntries(Object.entries(g).map(([id, n]) => [id, { class_type: n.class_type, inputs: n.inputs }])); // UI titles (_meta) are not submitted
    expect(strip(patchWorkflow(workflow, manifest, plan.values))).toEqual(strip(graph));
  });

  it("refuses to apply a benchmark to a different recipe version", () => {
    const { manifest } = loadRecipe(RECIPE);
    expect(() => assertBenchmarkCurrent(loadBenchmark(RECIPE, B1), { ...manifest, fingerprint: "0".repeat(64) })).toThrow(/Re-validate/);
    expect(() => loadBenchmark(RECIPE, "nope")).toThrow(/not registered/);
  });
});
