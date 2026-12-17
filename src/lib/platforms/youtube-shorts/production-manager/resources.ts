/**
 * YouTube Shorts resource picks.
 * Purpose: offer library matches and attach only an approved, unheld choice.
 * Inputs: the project and one owner decision.
 * Outputs: suggestion lists, or the updated project.
 * Dependencies: the existing suggest functions and the project store.
 * Side effects: writes cast, locations, or continuity. Does not generate files and does not start a GPU job.
 * Consumers: the Shorts story route.
 * Must not: attach a held board, a pending prop sheet, or a zero-score stand-in.
 * Tests: integration.test.ts. A missing chat does not call the actors model.
 */
import { StudioError } from "@/lib/comfy/errors";
import { listPropRefs } from "@/lib/library/prop-refs";
import { setCast } from "@/lib/projects/cast";
import { setLocations } from "@/lib/projects/locations";
import type { Project } from "@/lib/projects/schema";
import { suggestCast } from "@/lib/projects/suggest/cast";
import { suggestLocations } from "@/lib/projects/suggest/locations";
import { suggestOutfits } from "@/lib/projects/suggest/wardrobe";
import { suggestProps } from "@/lib/projects/suggest/props";
import { readProject, writeProject } from "@/lib/projects/store";
import { HELD_OUTFITS } from "@/lib/wardrobe/collection";
import { pendingApproval } from "@/lib/quality/approval";
import type { Chat } from "@/lib/director/llm";

export async function offerResources(projectId: string, query: string, chat?: Chat) {
  const project = await readProject(projectId);
  const talk = chat ?? null;
  const [cast, locations, wardrobe, props] = await Promise.all([
    suggestCast(project, talk),
    suggestLocations(project, talk),
    suggestOutfits(query, talk, undefined, { projectId }),
    suggestProps(query, talk, undefined, projectId),
  ]);
  return { cast, locations, wardrobe, props };
}

export async function acceptResource(projectId: string, input: { kind: "actor" | "location" | "wardrobe" | "prop"; id: string; shotId?: string; origin?: "generated" | "company" }) {
  if (input.kind === "wardrobe" && HELD_OUTFITS[input.id]) {
    throw new StudioError("validation", `${input.id} is held. It was not attached.`);
  }
  const project = await readProject(projectId);
  if (input.kind === "actor") {
    await setCast(projectId, [...project.cast.map((member) => ({ actorId: member.actorId, voiceId: member.voiceId, role: member.role })), { actorId: input.id }]);
    return readProject(projectId);
  }
  if (input.kind === "location") {
    await setLocations(projectId, [...project.locations, { locationId: input.id, why: "Owner pick" }]);
    return readProject(projectId);
  }
  if (input.kind === "wardrobe") {
    const wardrobes = project.continuity.wardrobes.some((item) => item.id === input.id)
      ? project.continuity.wardrobes
      : [...project.continuity.wardrobes, { id: input.id, actorId: null, description: input.id, refFile: null }];
    await writeProject(markShot(project, input.shotId, { ...project.continuity, wardrobes }));
    return readProject(projectId);
  }
  const props = await listPropRefs();
  const prop = props.find((item) => item.id === input.id);
  if (!prop || prop.hold || prop.status !== "approved" || !prop.file) {
    throw new StudioError("validation", `${input.id} is not an approved prop still. Nothing was attached.`);
  }
  const nextProps = project.continuity.props.filter((item) => item.id !== input.id).concat({
    id: input.id,
    name: prop.name,
    note: "",
    purpose: "",
    generic: input.origin !== "company",
    sheetFile: prop.file,
    origin: input.origin ?? "generated",
  });
  await writeProject(markShot(project, input.shotId, { ...project.continuity, props: nextProps }));
  return readProject(projectId);
}

function markShot(project: Project, shotId: string | undefined, continuity: Project["continuity"]): Project {
  const shots = project.shots.map((shot) => shot.id === shotId
    ? { ...shot, imageApproval: pendingApproval(), approval: pendingApproval() }
    : shot);
  return { ...project, continuity, shots, updatedAt: new Date().toISOString() };
}
