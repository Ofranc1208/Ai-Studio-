/**
 * Versioned benchmark runs of a recipe: the exact settings of a clip the owner
 * accepted, kept so new work changes one variable at a time against it.
 * Stored as data under recipes/<recipeId>/benchmarks/<id>/ (benchmark.json +
 * the exact submitted graph); nothing about a benchmark is hardcoded here.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";
import type { RecipeManifest } from "@/lib/comfy/types";
import { recipesRoot } from "@/lib/storage/roots";

export const BenchmarkSchema = z.object({
  schema: z.literal("studio.recipe-benchmark.v1"),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  version: z.string(),
  title: z.string(),
  status: z.enum(["approved", "retired"]),
  approvedBy: z.string().nullable(),
  recipe: z.object({ id: z.string(), version: z.string(), fingerprint: z.string() }),
  engineId: z.string(),
  defaults: z.object({
    seed: z.number().int().nonnegative(),
    negative: z.string(),
    aspect: z.enum(["9:16", "16:9"]),
    /** "actor-default" = the actor's visual-only default prompt (reproduces the benchmark prompt for that actor). */
    promptPolicy: z.enum(["actor-default"]),
  }),
  expected: z.object({ audioS: z.number(), frames: z.number(), fps: z.number(), width: z.number(), height: z.number(), trimS: z.number() }),
  settings: z.record(z.string()),
  run: z.object({ graphFile: z.string(), graphSha256: z.string(), prompt: z.string() }).passthrough(),
});
export type Benchmark = z.infer<typeof BenchmarkSchema>;

const benchmarksDir = (recipeId: string) => path.join(recipesRoot(), recipeId, "benchmarks");

export function loadBenchmark(recipeId: string, id: string): Benchmark {
  try {
    return BenchmarkSchema.parse(JSON.parse(readFileSync(path.join(benchmarksDir(recipeId), path.basename(id), "benchmark.json"), "utf8")));
  } catch (error) {
    if (error instanceof z.ZodError) throw new StudioError("validation", `Benchmark ${id} is malformed: ${error.issues[0]?.message}`);
    throw new StudioError("validation", `Benchmark "${id}" is not registered for recipe ${recipeId}.`);
  }
}

export function listBenchmarks(recipeId: string): Benchmark[] {
  try {
    return readdirSync(benchmarksDir(recipeId), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => loadBenchmark(recipeId, d.name));
  } catch {
    return [];
  }
}

export function loadBenchmarkGraph(recipeId: string, b: Benchmark): Record<string, unknown> {
  return JSON.parse(readFileSync(path.join(benchmarksDir(recipeId), b.id, b.run.graphFile), "utf8")) as Record<string, unknown>;
}

/** A benchmark only applies to the exact recipe version and graph it was validated on. */
export function assertBenchmarkCurrent(b: Benchmark, manifest: RecipeManifest): void {
  if (b.status !== "approved") throw new StudioError("validation", `Benchmark ${b.id} is ${b.status}.`);
  if (b.recipe.id !== manifest.id || b.recipe.version !== manifest.version || b.recipe.fingerprint !== manifest.fingerprint) {
    throw new StudioError(
      "validation",
      `Benchmark ${b.id} v${b.version} was validated on ${b.recipe.id} v${b.recipe.version} (${b.recipe.fingerprint.slice(0, 12)}…), not ${manifest.id} v${manifest.version} (${manifest.fingerprint.slice(0, 12)}…). Re-validate before using it.`,
    );
  }
}
