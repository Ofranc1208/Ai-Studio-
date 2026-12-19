/**
 * Accepted-picture guard.
 * Purpose: stop a per-shot still change from splitting a picture the owner accepted.
 * Inputs: a project and one shot id.
 * Outputs: the covered shot ids, or a refusal that writes nothing.
 * Dependencies: the visual record and the handoff pin.
 * Side effects: none.
 * Consumers: generate, review, replace, attach, choose, the storyboard queue, a Director paste that names a start image, and per-shot text cards.
 * Must not: approve, generate, or block a dry run.
 * Tests: phases.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { readProject } from "@/lib/projects/store";
import type { Project } from "@/lib/projects/schema";
import { readVisualRecord, visualDirectionCurrent } from "../visual-director/plan";

export async function coveredShotIds(project: Project): Promise<Set<string>> {
  if (project.script.source !== "youtube-shorts") return new Set();
  const record = await readVisualRecord(project.id);
  if (!visualDirectionCurrent(project, record)) return new Set();
  return new Set(record!.proposal.pictures.flatMap((picture) => picture.shotIds));
}

export async function refuseCoveredCut(projectId: string, shotId: string): Promise<void> {
  const covered = await coveredShotIds(await readProject(projectId));
  if (!covered.has(shotId)) return;
  throw new StudioError("validation", `Shot ${shotId} belongs to an accepted picture. Change it from the picture, not from this cut. Nothing was saved.`);
}
