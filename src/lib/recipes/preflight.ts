/** Shared pre-run checks for any recipe: licence, model files on disk, idle GPU queue. */
import { access } from "node:fs/promises";
import { fetchQueue } from "@/lib/comfy/client";
import { StudioError } from "@/lib/comfy/errors";
import type { RecipeManifest } from "@/lib/comfy/types";
import { getModel, modelFilePath } from "@/lib/models/registry";
import { gpuOwner } from "@/lib/projects/gpu-lock";

export function assertRecipeActive(manifest: RecipeManifest): void {
  if (manifest.status === "superseded") {
    throw new StudioError("validation", `Recipe ${manifest.id} is superseded by ${manifest.supersededBy ?? "a newer recipe"}; it is kept for reproduction only.`);
  }
}

export function assertLicensed(modelId: string): void {
  const model = getModel(modelId);
  if (!model || model.license.status !== "cleared") {
    throw new StudioError("license", `${modelId} is not cleared for this use.`);
  }
}

export async function assertModelFiles(relativePaths: string[]): Promise<void> {
  for (const rel of relativePaths) {
    try {
      await access(modelFilePath(rel));
    } catch {
      throw new StudioError("missing-model", `Missing model file ${rel}`);
    }
  }
}

/** One GPU job at a time (owner rule). */
export async function assertQueueIdle(): Promise<void> {
  // A side-venv finishing job (Kandinsky) holds the GPU outside ComfyUI's queue.
  const owner = gpuOwner();
  if (owner?.startsWith("finish:")) throw new StudioError("validation", `The GPU is busy (${owner}); one GPU job at a time.`);
  const queue = await fetchQueue();
  if (queue.queue_running.length > 0 || queue.queue_pending.length > 0) {
    throw new StudioError("validation", "ComfyUI already has a job in the queue. This studio runs one GPU job at a time.");
  }
}
