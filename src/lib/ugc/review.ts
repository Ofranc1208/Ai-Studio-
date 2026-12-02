/** Technical validation and owner review for saved talking clips. */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { applyReview, applyTechnical, evaluateTechnical, type ReviewInput } from "@/lib/quality/gates";
import { measureClip } from "@/lib/quality/validator";
import { voiceDir } from "@/lib/voices/store";
import type { UgcClip } from "./schema";
import { readUgcClip, ugcDir, writeUgcClip } from "./store";

type Expected = { frames: number; fps: number; width: number; height: number; trimS: number };

function expectedFor(clip: UgcClip): Expected {
  const e = (clip.repro as { expected?: Expected }).expected;
  if (e) return e;
  // Legacy clips: what the run asked for.
  return { frames: clip.frameCount ?? 0, fps: clip.fps, width: clip.width, height: clip.height, trimS: clip.durationS };
}

export async function runTechnicalValidation(id: string): Promise<UgcClip> {
  const clip = await readUgcClip(id);
  const dir = ugcDir(id);
  const reportFile = "technical_report.json";
  const expected = expectedFor(clip);
  const report = await measureClip({
    clipPath: path.join(dir, clip.videoFile),
    sourceWav: path.join(voiceDir(clip.voiceId), clip.takeFile),
    trimS: expected.trimS,
    reportPath: path.join(dir, reportFile),
  });
  const result = evaluateTechnical(report, expected);
  const now = new Date().toISOString();
  return writeUgcClip({ ...clip, quality: applyTechnical(clip.quality, result, reportFile, now), updatedAt: now });
}

export async function reviewClip(id: string, input: ReviewInput): Promise<UgcClip> {
  if (!input.by.trim()) throw new StudioError("validation", "Reviewer name is required.");
  const clip = await readUgcClip(id);
  const now = new Date().toISOString();
  const quality = applyReview(clip.quality, input, now);
  const approved = quality.production.status === "production_approved";
  return writeUgcClip({
    ...clip,
    quality,
    approval: { status: approved ? "approved" : "rejected", by: input.by, at: now, notes: input.notes },
    updatedAt: now,
  });
}

/** Never lose a finished render because the validator failed; record why instead. */
export async function runTechnicalValidationSafe(id: string): Promise<UgcClip> {
  try {
    return await runTechnicalValidation(id);
  } catch (error) {
    const clip = await readUgcClip(id);
    const msg = error instanceof Error ? error.message : String(error);
    const now = new Date().toISOString();
    return writeUgcClip({
      ...clip,
      quality: { ...clip.quality, technical: { ...clip.quality.technical, failures: [`validator error: ${msg}`], at: now } },
      updatedAt: now,
    });
  }
}
