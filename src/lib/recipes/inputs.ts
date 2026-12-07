/**
 * Keep recipe inputs the new graph actually takes. Size leftovers from a
 * text-to-image recipe and image-file leftovers from an edit recipe are
 * expected when switching; anything else is a configuration defect and is
 * refused rather than dropped.
 */
import { StudioError } from "@/lib/comfy/errors";
import { loadRecipe } from "./load";

const SIZE_KEYS = new Set(["width", "height"]);
const IMAGE_KEYS = /^image\d*$/;

function up16(n: number): number {
  return Math.ceil(n / 16) * 16;
}

export function recipeInputsKept(
  recipeId: string,
  inputs: Record<string, unknown>,
  frame?: { width: number; height: number },
): { inputs: Record<string, unknown>; dropped: string[] } {
  const { manifest } = loadRecipe(recipeId);
  const allowed = new Set(Object.keys(manifest.targets));
  const next: Record<string, unknown> = {};
  const dropped: string[] = [];
  const unexpected: string[] = [];
  for (const [k, v] of Object.entries(inputs)) {
    if (allowed.has(k)) next[k] = v;
    else if (SIZE_KEYS.has(k) || IMAGE_KEYS.test(k)) dropped.push(k);
    else unexpected.push(k);
  }
  if (unexpected.length) {
    throw new StudioError(
      "validation",
      `Recipe ${recipeId} does not take ${unexpected.join(", ")}. Those inputs belong to another recipe; drop them or pick a recipe that accepts them.`,
    );
  }
  if (allowed.has("width") && typeof next.width !== "number" && frame) {
    next.width = up16(frame.width);
    next.height = up16(frame.height);
  }
  return { inputs: next, dropped };
}
