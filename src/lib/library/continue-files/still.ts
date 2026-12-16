/**
 * Shared still-image preflight and one ComfyUI run.
 * Skip rules, uploads, and sidecar writes stay with the caller.
 * The save step runs before the GPU lock is released.
 * Must not: decide whether a file already exists, or mark anything approved.
 */
import { holdGpu } from "@/lib/projects/gpu-lock";
import { runWorkflow } from "@/lib/comfy/jobs";
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";
import type { RecordMeta } from "@/lib/provenance/store";
import { loadRecipe } from "@/lib/recipes/load";
import { assertLicensed, assertModelFiles, assertQueueIdle, assertRecipeActive } from "@/lib/recipes/preflight";
import { patchWorkflow } from "@/lib/recipes/validate";

const TIMEOUT_MS = 10 * 60_000;

export type StillRecipe = { manifest: RecipeManifest; workflow: ComfyApiWorkflow };

export function loadStill(recipeId: string): StillRecipe {
  const recipe = loadRecipe(recipeId);
  assertRecipeActive(recipe.manifest);
  recipe.manifest.modelIds.forEach(assertLicensed);
  return recipe;
}

export function stillGraph(recipe: StillRecipe, inputs: Record<string, unknown>): ComfyApiWorkflow {
  return patchWorkflow(recipe.workflow, recipe.manifest, inputs);
}

/** Runs one patched graph under the GPU lock, then the caller's save, then releases the lock. */
export async function renderStill<T>(
  recipe: StillRecipe,
  graph: ComfyApiWorkflow | (() => Promise<ComfyApiWorkflow>),
  opts: {
    hold: string;
    label: string;
    filenamePrefix: string;
    clientTag: string;
    record: { kind: RecordMeta["kind"]; label: string; subject: { type: string; id: string; detail?: string } };
  },
  save: (run: { bytes: Buffer; promptId: string }) => Promise<T>,
): Promise<T> {
  await assertModelFiles(recipe.manifest.requiredModels);
  const release = holdGpu(opts.hold);
  try {
    await assertQueueIdle();
    const workflow = typeof graph === "function" ? await graph() : graph;
    const run = await runWorkflow(workflow, {
      label: opts.label,
      outputNode: recipe.manifest.outputNode ?? "",
      filenamePrefix: opts.filenamePrefix,
      timeoutMs: TIMEOUT_MS,
      clientTag: opts.clientTag,
      record: { kind: opts.record.kind, label: opts.record.label, subject: opts.record.subject, manifest: recipe.manifest },
    });
    return await save({ bytes: run.bytes, promptId: run.promptId });
  } finally {
    release();
  }
}
