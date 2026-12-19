/** Owner decisions on a project: take selection and approval of project-file takes. */
import { StudioError } from "@/lib/comfy/errors";
import { assertNotExperimental, decide } from "@/lib/quality/approval";
import { IMAGE_PIN, resolveRef, SHOT_TAKE_PIN, shotMediaRef } from "./refs";
import type { Project, Shot } from "./schema";
import { findShot, replaceShot, selectedTake, withSelectedTake } from "./shots";
import { refuseCoveredCut } from "@/lib/platforms/youtube-shorts/production-manager/guard";
import { updateLocked } from "./store";

export async function selectShotTake(id: string, shotId: string, takeId: string, at = new Date().toISOString()): Promise<Project> {
  return updateLocked(id, (project) => withSelectedTake(project, shotId, takeId, at));
}

/**
 * Approve or reject the media a shot uses when it is a project file (e.g. a
 * B-roll take). Library records (scenes, talking clips) are approved on their
 * own pages with their own checks.
 */
export async function reviewShot(
  id: string,
  shotId: string,
  input: { decision: "approve" | "reject"; by: string; notes?: string; /** "image" = the shot's project-file start image (default: the media the edit uses). */ target?: "image" | "media" },
  at = new Date().toISOString(),
): Promise<Project> {
  if (input.target === "image") {
    await refuseCoveredCut(id, shotId);
    return updateLocked(id, async (project) => reviewStartImage(project, findShot(project, shotId), input, at));
  }
  return updateLocked(id, async (project) => {
    const shot = findShot(project, shotId);
    const ref = shotMediaRef(shot);
    if (!ref) throw new StudioError("validation", `Shot ${shotId} has nothing to review yet.`);
    if (ref.kind !== "file") throw new StudioError("validation", `Shot ${shotId} uses ${ref.kind} ${ref.id}; review it on its own page.`);
    if (input.decision === "approve") assertNotExperimental(Boolean(selectedTake(shot)?.experimental), `shot ${shotId}`);
    const r = await resolveRef(id, ref);
    if (input.decision === "approve" && r.checks.some((c) => !c.ok)) throw new StudioError("validation", `Cannot approve shot ${shotId}: ${r.checks.map((c) => c.reason).join("; ")}`);
    const approval = decide({ ...input, pins: { [SHOT_TAKE_PIN]: r.sha256 }, at });
    return replaceShot(project, { ...shot, approval }, at, `shot_${input.decision === "approve" ? "approved" : "rejected"} ${shotId}`);
  });
}

/**
 * Approve or reject a project-file start image (a designed still, a graphic's
 * poster, an uploaded replacement). Pinned to the file hash. When that same
 * file is also what the edit uses (stills and graphics without a clip), the
 * shot approval is recorded too so the final-edit gate passes on one decision.
 */
async function reviewStartImage(project: Project, shot: Shot, input: { decision: "approve" | "reject"; by: string; notes?: string }, at: string): Promise<Project> {
  const ref = shot.startImage;
  if (!ref) throw new StudioError("validation", `Shot ${shot.id} has no image yet.`);
  if (ref.kind !== "file") throw new StudioError("validation", `Shot ${shot.id}'s image is scene ${ref.id}; approve it with its scene checks.`);
  const r = await resolveRef(project.id, ref);
  if (input.decision === "approve" && r.checks.some((c) => !c.ok)) throw new StudioError("validation", `Cannot approve ${shot.id}'s image: ${r.checks.map((c) => c.reason).join("; ")}`);
  const imageApproval = decide({ ...input, pins: { [IMAGE_PIN]: r.sha256 }, at });
  const media = shotMediaRef(shot);
  const sameFile = Boolean(media && media.kind === "file" && media.file === ref.file);
  const approval = sameFile ? decide({ ...input, pins: { [SHOT_TAKE_PIN]: r.sha256 }, at }) : shot.approval;
  return replaceShot(project, { ...shot, imageApproval, approval }, at, `image_${input.decision === "approve" ? "approved" : "rejected"} ${shot.id}`);
}

/**
 * One decision for every shot that shares a picture still. The file is checked
 * once. A shot with a different file or no image throws before anything is written.
 */
export async function reviewSharedStartImage(
  id: string,
  shotIds: string[],
  input: { decision: "approve" | "reject"; by: string; notes?: string },
  at = new Date().toISOString(),
  hooks?: { afterRead?: () => Promise<void> },
): Promise<Project> {
  if (hooks?.afterRead) await hooks.afterRead();
  return updateLocked(id, async (project) => {
    const wanted = shotIds.map((shotId) => findShot(project, shotId));
    const ref = wanted[0]?.startImage;
    if (!ref || ref.kind !== "file" || !ref.file) throw new StudioError("validation", "This picture has no still to review. Nothing was saved.");
    for (const shot of wanted) {
      const image = shot.startImage;
      if (!image || image.kind !== "file" || image.file !== ref.file || image.sha256 !== ref.sha256) {
        throw new StudioError("validation", `Shot ${shot.id} does not share this picture's still. Nothing was saved.`);
      }
    }
    const resolved = await resolveRef(id, ref);
    if (input.decision === "approve" && resolved.checks.some((check) => !check.ok)) {
      throw new StudioError("validation", `Cannot approve this picture: ${resolved.checks.map((check) => check.reason).join("; ")}`);
    }
    const imageApproval = decide({ ...input, pins: { [IMAGE_PIN]: resolved.sha256 }, at });
    const ids = new Set(shotIds);
    const shots = project.shots.map((shot) => {
      if (!ids.has(shot.id)) return shot;
      const media = shotMediaRef(shot);
      const sameFile = Boolean(media && media.kind === "file" && media.file === ref.file);
      const approval = sameFile ? decide({ ...input, pins: { [SHOT_TAKE_PIN]: resolved.sha256 }, at }) : shot.approval;
      return { ...shot, imageApproval, approval };
    });
    return {
      ...project,
      shots,
      history: [...project.history, { at, event: `image_${input.decision === "approve" ? "approved" : "rejected"}`, detail: shotIds.join(",") }],
      updatedAt: at,
    };
  });
}
