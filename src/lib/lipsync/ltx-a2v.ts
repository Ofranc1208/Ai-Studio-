/** LTX-2.5 audio-to-video adapter (official two-stage distilled topology). */
import { a2vStageDims, a2vTiming, TALKING_FPS } from "@/lib/ugc/frames";
import type { LipSyncEngine, LipSyncPlan, LipSyncRequest } from "./engine";

export const LTX_A2V_TWO_STAGE: LipSyncEngine = {
  id: "ltx-2.5-a2v-two-stage",
  title: "LTX-2.5 A2V — official two-stage distilled (local)",
  modelId: "ltx-2.5-a2v",
  recipeId: "ltx-2.5-a2v-two-stage",
  plan(req: LipSyncRequest): LipSyncPlan {
    const timing = a2vTiming(req.audioDurationS, TALKING_FPS);
    const dims = a2vStageDims(req.aspect);
    return {
      recipeId: this.recipeId,
      values: {
        image: req.imageRef,
        audio: req.audioRef,
        duration: timing.trimS,
        prompt: req.prompt,
        negative: req.negative,
        width: dims.stage1.width,
        height: dims.stage1.height,
        length: timing.frames,
        seed: req.seed,
        seedRefine: req.seed,
        filenamePrefix: req.filenamePrefix,
      },
      expected: {
        frames: timing.frames,
        fps: timing.fps,
        width: dims.final.width,
        height: dims.final.height,
        trimS: timing.trimS,
        droppedTailS: timing.droppedTailS,
      },
      repro: {
        engine: this.id,
        topology: "two-stage: 8-step base + x2 latent upscale + 3-step refine; audio frozen in both stages; original audio muxed",
        stage1: dims.stage1,
        final: dims.final,
        frames: timing.frames,
        fps: timing.fps,
        trimS: timing.trimS,
        audioS: timing.audioS,
        droppedTailS: timing.droppedTailS,
        seed: req.seed,
        seedRefine: req.seed,
      },
    };
  },
};
