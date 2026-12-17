/**
 * B-roll motion recipes: which image-to-video recipe animates a shot's still,
 * and the allow-listed values it takes. Three options, all local:
 *  - ltx-2.5-i2v: ComfyUI's native LTX-2.5 image-to-video (no audio input);
 *  - ltx-2.5-a2v-two-stage: the A2V benchmark recipe driven by a silent track.
 *  - minimax-h3-i2v: MiniMax H3 image-to-video (best local motion realism; own soundscape).
 * Choice order: request, shot.motionRecipeId, env STUDIO_BROLL_RECIPE, default.
 */
import { StudioError } from "@/lib/comfy/errors";
import { getLipSyncEngine } from "@/lib/lipsync/engine";
import { a2vStageDims, a2vTiming, TALKING_FPS } from "@/lib/ugc/frames";

export const BROLL_RECIPES = ["ltx-2.5-i2v", "ltx-2.5-a2v-two-stage", "minimax-h3-i2v"] as const;

/** MiniMax H3 runs at 24 fps on a 17k+5 frame grid; trained range is about 124-362 frames (~5-15 s). */
export const H3_FPS = 24;
export const H3_MIN_FRAMES = 124;
export function h3Frames(durationS: number): number {
  const want = Math.max(H3_MIN_FRAMES, Math.ceil(durationS * H3_FPS));
  return want + ((17 - ((want - 5) % 17)) % 17);
}
/** 9:16 at about 0.88 MP (multiples of 32), the size H3 was run at on this machine. */
export const h3Dims = (aspect: "9:16" | "16:9") => (aspect === "9:16" ? { width: 704, height: 1248 } : { width: 1248, height: 704 });
/** H3's multimodal script format: the start image is fully referenced; the shot text follows. */
export function h3Prompt(motion: string): string {
  return `For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.\n\nintegrated_multimodal_description:\n\n[Shot 1] ${motion.trim()}`;
}
export type BrollRecipeId = (typeof BROLL_RECIPES)[number];
/** Default after the 2026-12-02 comparison: same visual result as the silent-A2V option, no audio upload, faster. */
export const DEFAULT_BROLL_RECIPE: BrollRecipeId = "ltx-2.5-i2v";

export function motionControlFor(workflows: string[], recipeId: string): { supported: boolean } {
  return { supported: workflows.includes(recipeId) };
}

export function resolveBrollRecipe(...choices: Array<string | null | undefined>): BrollRecipeId {
  const id = [...choices, process.env.STUDIO_BROLL_RECIPE?.trim()].find((c) => c) ?? DEFAULT_BROLL_RECIPE;
  if (!(BROLL_RECIPES as readonly string[]).includes(id)) throw new StudioError("validation", `Unknown B-roll recipe "${id}". Choose one of ${BROLL_RECIPES.join(", ")}.`);
  return id as BrollRecipeId;
}

export type BrollRequest = { imageRef: string; audioRef: string; durationS: number; prompt: string; negative: string; seed: number; aspect: "9:16" | "16:9"; filenamePrefix: string; jobTag: string };
export type BrollPlan = { values: Record<string, unknown>; needsSilentAudio: boolean; expected: Record<string, unknown>; repro: Record<string, unknown> };

export function planBroll(recipeId: BrollRecipeId, r: BrollRequest): BrollPlan {
  if (recipeId === "ltx-2.5-a2v-two-stage") {
    const pl = getLipSyncEngine().plan({ jobTag: r.jobTag, imageRef: r.imageRef, audioRef: r.audioRef, audioDurationS: r.durationS, prompt: r.prompt, negative: r.negative, seed: r.seed, aspect: r.aspect, filenamePrefix: r.filenamePrefix });
    return { values: pl.values, needsSilentAudio: true, expected: pl.expected, repro: pl.repro };
  }
  if (recipeId === "minimax-h3-i2v") {
    const frames = h3Frames(r.durationS);
    const d = h3Dims(r.aspect);
    return {
      values: { image: r.imageRef, prompt: h3Prompt(r.prompt), width: d.width, height: d.height, length: frames, seed: r.seed, filenamePrefix: r.filenamePrefix },
      needsSilentAudio: false,
      expected: { frames, fps: H3_FPS, width: d.width, height: d.height, trimS: frames / H3_FPS, droppedTailS: 0 },
      repro: { engine: "minimax-h3-i2v", topology: "H3 FL2VA int8, first frame only, 20 steps res_multistep, joint video+audio latent", final: d, frames, fps: H3_FPS, seed: r.seed },
    };
  }
  const timing = a2vTiming(r.durationS, TALKING_FPS);
  const dims = a2vStageDims(r.aspect);
  return {
    values: { image: r.imageRef, prompt: r.prompt, negative: r.negative, width: dims.stage1.width, height: dims.stage1.height, length: timing.frames, seed: r.seed, seedRefine: r.seed, filenamePrefix: r.filenamePrefix },
    needsSilentAudio: false,
    expected: { frames: timing.frames, fps: timing.fps, width: dims.final.width, height: dims.final.height, trimS: timing.frames / timing.fps, droppedTailS: 0 },
    repro: { engine: "ltx-2.5-i2v", topology: "two-stage native I2V: 8-step base + x2 latent upscale + 3-step refine; joint audio-video latent", stage1: dims.stage1, final: dims.final, frames: timing.frames, fps: timing.fps, seed: r.seed },
  };
}
