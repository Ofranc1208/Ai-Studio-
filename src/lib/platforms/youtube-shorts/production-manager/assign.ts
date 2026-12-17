/**
 * Assign a person already on the project to one shot.
 * Purpose: record the owner's resource choice. It does not generate a person or a prop.
 * Inputs: a shot id and the chosen actor, set, and prop ids.
 * Outputs: the updated project.
 * Dependencies: the project store.
 * Side effects: shot refs and lock. Image approval returns to pending. Media stays.
 * Consumers: the story route.
 * Must not: start a GPU job.
 * Tests: the cross-department Shorts fixture.
 */
import { StudioError } from "@/lib/comfy/errors";
import { pendingApproval } from "@/lib/quality/approval";
import { readProject, writeProject } from "@/lib/projects/store";

export async function assignShot(projectId: string, input: { shotId: string; actorId: string | null; setId: string | null; propIds: string[] }) {
  const project = await readProject(projectId);
  const shot = project.shots.find((item) => item.id === input.shotId);
  if (!shot) throw new StudioError("validation", "That shot is not on this project.");
  if (input.actorId && !project.cast.some((member) => member.actorId === input.actorId)) {
    throw new StudioError("validation", "Choose an actor that is already on this project, or leave the shot without a person.");
  }
  const props = project.continuity.props.map((prop) => prop.id);
  if (input.propIds.some((id) => !props.includes(id))) throw new StudioError("validation", "That prop is not on this project.");
  const shots = project.shots.map((item) => item.id === shot.id
    ? {
      ...item,
      refs: { ...item.refs, characterId: input.actorId },
      lock: { ...item.lock, actor: Boolean(input.actorId), setId: input.setId, props: input.propIds },
      imageApproval: pendingApproval(),
      approval: pendingApproval(),
    }
    : item);
  await writeProject({ ...project, shots, updatedAt: new Date().toISOString() });
}
