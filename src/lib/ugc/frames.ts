/**
 * Frame/duration math for LTX-2.5 audio-to-video.
 *
 * Official rule (Lightricks LTX-2.5 A2V workflow, "calculate frames count"
 * node): frames = 1 + floor(fps * duration / 8) * 8. The video therefore never
 * runs longer than the driving audio. CP3 used round() and clamped every take
 * to 5–8 s, which made the video longer than the audio (6.96 s → 7.04 s; a
 * 3.8 s line would have become 5.04 s with 1.2 s of unconditioned video).
 */
export { wavDurationSeconds } from "@/lib/media/wav";

export const TALKING_FPS = 24;
/** Shortest take accepted: 9 frames is the smallest valid LTX length. */
export const MIN_AUDIO_S = 1;
/** Longest take per clip. Longer scripts must be split into separate takes. */
export const MAX_AUDIO_S = 10;

export type A2vTiming = {
  frames: number;
  /**
   * Seconds of audio to trim to: frames / fps, capped at the take length. The
   * "+1" frame of the 8n+1 rule means video can exceed audio by < 1 frame
   * (41.7 ms at 24 fps), exactly as upstream (5 s → 121 frames = 5.042 s).
   */
  trimS: number;
  audioS: number;
  /** Audio tail not covered by video (0 <= tail < 8 frames). */
  droppedTailS: number;
  fps: number;
};

export function a2vTiming(audioS: number, fps = TALKING_FPS, maxS = MAX_AUDIO_S): A2vTiming {
  if (!Number.isFinite(audioS) || audioS <= 0) throw new RangeError("Audio duration must be a positive number.");
  if (audioS < MIN_AUDIO_S) throw new RangeError(`Take is ${audioS.toFixed(2)} s; minimum is ${MIN_AUDIO_S} s.`);
  if (audioS > maxS) throw new RangeError(`Take is ${audioS.toFixed(2)} s; maximum per clip is ${maxS} s. Split the script.`);
  const frames = 1 + Math.floor((fps * audioS) / 8) * 8;
  const trimS = Math.min(frames / fps, audioS);
  return { frames, trimS, audioS, droppedTailS: Math.max(0, audioS - frames / fps), fps };
}

/** Legacy CP3 helper kept only so old metadata can be explained. Do not use for new jobs. */
export function legacyCp3FrameLength(durationSec: number, fps = TALKING_FPS): { length: number; duration: number } {
  const clamped = Math.min(8, Math.max(5, durationSec));
  const n = Math.round((Math.round(clamped * fps) - 1) / 8);
  const length = 8 * Math.max(1, n) + 1;
  return { length, duration: length / fps };
}

export function alignDim(px: number, multiple = 32): number {
  return Math.max(multiple, Math.floor(px / multiple) * multiple);
}

export type StageDims = { stage1: { width: number; height: number }; final: { width: number; height: number } };

/**
 * Two-stage geometry. Upstream samples stage 1 at 960x544 and upscales the
 * latent x2. Portrait 9:16 uses the transposed base 544x960 → 1088x1920.
 */
export function a2vStageDims(aspect: "9:16" | "16:9" = "9:16"): StageDims {
  const stage1 = aspect === "9:16" ? { width: 544, height: 960 } : { width: 960, height: 544 };
  return { stage1, final: { width: stage1.width * 2, height: stage1.height * 2 } };
}
