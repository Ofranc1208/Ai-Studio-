/** Owner decisions on a project: take selection and approval of project-file takes. */
import { StudioError } from "@/lib/comfy/errors";
import { assertNotExperimental, decide } from "@/lib/quality/approval";
import { IMAGE_PIN, resolveRef, SHOT_TAKE_PIN, shotMediaRef } from "./refs";
import type { Project, Shot } from "./schema";
import { findShot, replaceShot, selectedTake, withSelectedTake } from "./shots";
import { readProject, writeProject } from "./store";

export async function selectShotTake(id: string, shotId: string, takeId: string, at = new Date().toISOString()): Promise<Project> {
  return writeProject(withSelectedTake(await readProject(id), shotId, takeId, at));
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
  const p = await readProject(id);
  const shot = findShot(p, shotId);
  if (input.target === "image") return reviewStartImage(p, shot, input, at);
  const ref = shotMediaRef(shot);
  if (!ref) throw new StudioError("validation", `Shot ${shotId} has nothing to review yet.`);
  if (ref.kind !== "file") throw new StudioError("validation", `Shot ${shotId} uses ${ref.kind} ${ref.id}; review it on its own page.`);
  if (input.decision === "approve") assertNotExperimental(Boolean(selectedTake(shot)?.experimental), `shot ${shotId}`);
  const r = await resolveRef(id, ref);
  if (input.decision === "approve" && r.checks.some((c) => !c.ok)) throw new StudioError("validation", `Cannot approve shot ${shotId}: ${r.checks.map((c) => c.reason).join("; ")}`);
  const approval = decide({ ...input, pins: { [SHOT_TAKE_PIN]: r.sha256 }, at });
  return writeProject(replaceShot(p, { ...shot, approval }, at, `shot_${input.decision === "approve" ? "approved" : "rejected"} ${shotId}`));
}

/**
 * Approve or reject a project-file start image (a designed still, a graphic's
 * poster, an uploaded replacement). Pinned to the file hash. When that same
 * file is also what the edit uses (stills and graphics without a clip), the
 * shot approval is recorded too so the final-edit gate passes on one decision.
 */
async function reviewStartImage(p: Project, shot: Shot, input: { decision: "approve" | "reject"; by: string; notes?: string }, at: string): Promise<Project> {
  const ref = shot.startImage;
  if (!ref) throw new StudioError("validation", `Shot ${shot.id} has no image yet.`);
  if (ref.kind !== "file") throw new StudioError("validation", `Shot ${shot.id}'s image is scene ${ref.id}; approve it with its scene checks.`);
  const r = await resolveRef(p.id, ref);
  if (input.decision === "approve" && r.checks.some((c) => !c.ok)) throw new StudioError("validation", `Cannot approve ${shot.id}'s image: ${r.checks.map((c) => c.reason).join("; ")}`);
  const imageApproval = decide({ ...input, pins: { [IMAGE_PIN]: r.sha256 }, at });
  const media = shotMediaRef(shot);
  const sameFile = Boolean(media && media.kind === "file" && media.file === ref.file);
  const approval = sameFile ? decide({ ...input, pins: { [SHOT_TAKE_PIN]: r.sha256 }, at }) : shot.approval;
  return writeProject(replaceShot(p, { ...shot, imageApproval, approval }, at, `image_${input.decision === "approve" ? "approved" : "rejected"} ${shot.id}`));
}
