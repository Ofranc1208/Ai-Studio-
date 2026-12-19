/**
 * Stamp one accepted resource onto the shots in a picture.
 * Purpose: record the owner's choice without clearing the other choices.
 * Inputs: shot ids, the visual revision, and the one resource being set or cleared.
 * Outputs: the updated project.
 * Dependencies: the project store.
 * Side effects: shot refs and lock. Image approval returns to pending. Media stays.
 * Consumers: the story route, through acceptResource and clearResource.
 * Must not: start a GPU job, approve a still, or copy the first actor onto other pictures.
 * Tests: requirements.test.ts and phases.test.ts.
 * assignShot and assignShots were removed. They had no production caller once bindResource became the writer.
 */
import { StudioError } from "@/lib/comfy/errors";
import { pendingApproval } from "@/lib/quality/approval";
import type { Project } from "@/lib/projects/schema";
import { updateLocked } from "@/lib/projects/store";

/** Stamp one accepted resource onto the named shots without clearing the other choices. */
export function bindResource(project: Project, input: { shotIds: string[]; visualRevision: string; actorId?: string | null; withIds?: string[]; setId?: string | null; propIds?: string[]; wardrobe?: string | null }): Project {
  if (!input.visualRevision) throw new StudioError("validation", "Accept the current visual direction before preparing resources. Nothing was saved.");
  const wanted = new Set(input.shotIds);
  if ([...wanted].some((id) => !project.shots.some((shot) => shot.id === id))) throw new StudioError("validation", "That shot is not on this project.");
  const shots = project.shots.map((shot) => {
    if (!wanted.has(shot.id)) return shot;
    const actorId = input.actorId === undefined ? shot.refs.characterId : input.actorId;
    const withIds = input.withIds ?? shot.refs.with;
    return {
      ...shot,
      refs: { ...shot.refs, characterId: actorId, with: withIds },
      lock: {
        ...shot.lock,
        actor: Boolean(actorId),
        setId: input.setId === undefined ? shot.lock.setId : input.setId,
        props: input.propIds === undefined ? shot.lock.props : input.propIds,
        wardrobe: input.wardrobe === undefined ? shot.lock.wardrobe : input.wardrobe,
        visualRevision: input.visualRevision,
      },
      imageApproval: pendingApproval(),
      approval: pendingApproval(),
    };
  });
  return { ...project, shots, updatedAt: new Date().toISOString() };
}

/** Clear one chosen resource on every named shot. Other locks stay. */
export async function clearResource(projectId: string, input: { shotIds: string[]; visualRevision: string; clear: "person" | "place" | "wardrobe" | "object" }) {
  const patch = input.clear === "person" ? { actorId: null }
    : input.clear === "place" ? { setId: null }
    : input.clear === "wardrobe" ? { wardrobe: null }
    : { propIds: [] as string[] };
  await updateLocked(projectId, (project) => bindResource(project, { shotIds: input.shotIds, visualRevision: input.visualRevision, ...patch }));
}
