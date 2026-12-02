/** Technical validation and owner review for saved talking clips. */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { changedPins, assertNotExperimental } from "@/lib/quality/approval";
import { applyReview, applyTechnical, evaluateTechnical, type ReviewInput } from "@/lib/quality/gates";
import { measureClip } from "@/lib/quality/validator";
import { voiceDir } from "@/lib/voices/store";
import { currentClipPins } from "./gate";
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

/** A clip can be approved only if it was made from approved inputs that are still unchanged. */
async function assertApprovable(clip: UgcClip): Promise<void> {
  assertNotExperimental(clip.experimental, `clip ${clip.id}`);
  if (!Object.keys(clip.pins).length) throw new StudioError("validation", `Cannot approve clip ${clip.id}: it predates input pinning. Regenerate it from approved inputs.`);
  const changed = changedPins(clip.pins, await currentClipPins(clip));
  if (changed.length) throw new StudioError("validation", `Cannot approve clip ${clip.id}: inputs changed since generation (${changed.join(", ")}). Regenerate it.`);
}

/** Pure owner review of a clip record (throws if approval rules are not met). Shared by review and promotion. */
export function withOwnerReview(clip: UgcClip, input: ReviewInput, now: string): UgcClip {
  if (!input.by.trim()) throw new StudioError("validation", "Reviewer name is required.");
  const quality = applyReview(clip.quality, input, now);
  const approved = quality.production.status === "production_approved";
  return {
    ...clip,
    quality,
    approval: { status: approved ? "approved" : "rejected", by: input.by, at: now, notes: input.notes },
    updatedAt: now,
  };
}

export async function reviewClip(id: string, input: ReviewInput): Promise<UgcClip> {
  if (!input.by.trim()) throw new StudioError("validation", "Reviewer name is required.");
  const clip = await readUgcClip(id);
  if (input.decision === "approve") await assertApprovable(clip);
  return writeUgcClip(withOwnerReview(clip, input, new Date().toISOString()));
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
