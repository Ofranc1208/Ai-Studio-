import { readFileSync } from "node:fs";
import path from "node:path";
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";
import { recipesRoot } from "@/lib/storage/roots";

export { recipesRoot };

export function loadRecipe(id: string): { manifest: RecipeManifest; workflow: ComfyApiWorkflow } {
  const dir = path.join(recipesRoot(), id);
  const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8")) as RecipeManifest;
  const workflow = JSON.parse(readFileSync(path.join(dir, "workflow.api.json"), "utf8")) as ComfyApiWorkflow;
  if (manifest.id !== id) {
    throw new Error(`Recipe folder ${id} does not match manifest.id ${manifest.id}`);
  }
  return { manifest, workflow };
}
