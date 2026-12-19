/**
 * YouTube Shorts resource picks.
 * Purpose: offer library matches and attach only an approved, unheld choice.
 * Inputs: the project and one owner decision.
 * Outputs: suggestion lists, or the updated project.
 * Dependencies: the existing suggest functions and the project store.
 * Side effects: writes cast, locations, or continuity when the owner accepts. Does not generate files and does not start a GPU job.
 * Consumers: the Shorts story route.
 * Must not: attach a held board, a pending prop sheet, a rejected asset, or a zero-score stand-in. Must not call a model.
 * Tests: integration.test.ts and requirements.test.ts.
 */
import { readActor } from "@/lib/actors/store";
import { readVoice } from "@/lib/voices/store";
import { listActors } from "@/lib/actors/store";
import { StudioError } from "@/lib/comfy/errors";
import { listPropRefs } from "@/lib/library/prop-refs";
import { readLocation, listLocations } from "@/lib/locations/store";
import { readProject, updateLocked } from "@/lib/projects/store";
import { suggestCast } from "@/lib/projects/suggest/cast";
import { suggestLocations } from "@/lib/projects/suggest/locations";
import { actorLine, locationLine, outfitLine, propLine } from "@/lib/projects/suggest/lines";
import { scoreText } from "@/lib/projects/suggest/rank";
import { suggestOutfits } from "@/lib/projects/suggest/wardrobe";
import { suggestProps } from "@/lib/projects/suggest/props";
import { HELD_OUTFITS } from "@/lib/wardrobe/collection";
import { listOutfits } from "@/lib/wardrobe/store";
import { pendingApproval } from "@/lib/quality/approval";
import type { Project } from "@/lib/projects/schema";
import { bindResource } from "./assign";

export type ResourceKind = "actor" | "location" | "wardrobe" | "prop";

export type ResourceOffer = {
  kind: ResourceKind;
  approved: Array<{ id: string; why: string }>;
  awaiting: Array<{ id: string; why: string }>;
  held: string[];
  rejected: string[];
  missing: boolean;
  note: string;
};

/** Word matches for one requirement. `null` chat keeps this off the model. */
export async function offerRequirement(projectId: string, kind: ResourceKind, query: string): Promise<ResourceOffer> {
  const project = await readProject(projectId);
  if (kind === "actor") return actorOffer(project, query);
  if (kind === "location") return locationOffer(project, query);
  if (kind === "wardrobe") return wardrobeOffer(query, projectId);
  return propOffer(query, projectId);
}

export async function acceptResource(projectId: string, input: { kind: ResourceKind; id: string; shotId?: string; shotIds?: string[]; origin?: "generated" | "company"; role?: string; visualRevision?: string }, hooks?: { afterRead?: () => Promise<void> }) {
  if (input.kind === "wardrobe" && HELD_OUTFITS[input.id]) {
    throw new StudioError("validation", `${input.id} is held. It was not attached.`);
  }
  const shotIds = input.shotIds ?? (input.shotId ? [input.shotId] : []);
  const at = new Date().toISOString();
  const actor = input.kind === "actor" ? await readActor(input.id).catch(() => null) : null;
  if (input.kind === "actor" && (!actor || actor.approval.status !== "approved" || !actor.references.masterPortrait)) {
    throw new StudioError("validation", `${input.id} is not an approved actor with a master portrait. Nothing was attached.`);
  }
  const voiceId = actor?.references.voiceProfile ?? null;
  if (voiceId) await readVoice(voiceId).catch(() => { throw new StudioError("validation", `Voice ${voiceId} not found.`); });
  const location = input.kind === "location" ? await readLocation(input.id).catch(() => null) : null;
  if (input.kind === "location" && (!location || !location.plates.some((plate) => plate.status === "approved"))) {
    throw new StudioError("validation", `${input.id} has no approved plate. Nothing was attached.`);
  }
  const outfit = input.kind === "wardrobe" ? (await listOutfits()).find((item) => item.id === input.id) : undefined;
  if (input.kind === "wardrobe" && (!outfit || outfit.hold || outfit.approval.status !== "approved" || !outfit.file)) {
    throw new StudioError("validation", `${input.id} is not an approved wardrobe board. Nothing was attached.`);
  }
  const prop = input.kind === "prop" ? (await listPropRefs()).find((item) => item.id === input.id) : undefined;
  if (input.kind === "prop" && (!prop || prop.hold || prop.status !== "approved" || !prop.file)) {
    throw new StudioError("validation", `${input.id} is not an approved prop still. Nothing was attached.`);
  }
  if (hooks?.afterRead) await hooks.afterRead();
  return updateLocked(projectId, (current) => {
    let next = current;
    if (input.kind === "actor" && actor && !current.cast.some((member) => member.actorId === input.id)) {
      next = { ...next, cast: [...next.cast, { actorId: input.id, voiceId, role: input.role ?? "" }], history: [...next.history, { at, event: "cast_set", detail: input.id }], updatedAt: at };
    }
    if (input.kind === "location" && !next.locations.some((item) => item.locationId === input.id)) {
      if (next.locations.length >= 3) throw new StudioError("validation", "Pick at most 3 locations.");
      next = { ...next, locations: [...next.locations, { locationId: input.id, why: "Owner pick" }], history: [...next.history, { at, event: "locations_set", detail: input.id }], updatedAt: at };
    }
    if (input.kind === "wardrobe" && outfit?.file) {
      const wardrobes = next.continuity.wardrobes.some((item) => item.id === input.id)
        ? next.continuity.wardrobes
        : [...next.continuity.wardrobes, { id: input.id, actorId: null, description: input.id, refFile: outfit.file }];
      next = markShot(next, input.shotId, { ...next.continuity, wardrobes });
    }
    if (input.kind === "prop" && prop?.file) {
      const props = next.continuity.props.filter((item) => item.id !== input.id).concat({
        id: input.id, name: prop.name, note: "", purpose: "", generic: input.origin !== "company", sheetFile: prop.file, origin: input.origin ?? "generated",
      });
      next = markShot(next, input.shotId, { ...next.continuity, props });
    }
    if (!input.visualRevision || shotIds.length === 0) return next;
    const patch = input.kind === "actor" ? { actorId: input.id }
      : input.kind === "location" ? { setId: input.id }
        : input.kind === "wardrobe" ? { wardrobe: input.id }
          : { propIds: [input.id] };
    return bindResource(next, { shotIds, visualRevision: input.visualRevision, ...patch });
  });
}

function markShot(project: Project, shotId: string | undefined, continuity: Project["continuity"]): Project {
  const shots = project.shots.map((shot) => shot.id === shotId
    ? { ...shot, imageApproval: pendingApproval(), approval: pendingApproval() }
    : shot);
  return { ...project, continuity, shots, updatedAt: new Date().toISOString() };
}

function splitPicks(kind: ResourceKind, picks: Array<{ id: string; why: string; ready?: boolean }>, held: string[], rejected: string[], unavailable?: string): ResourceOffer {
  const approved = picks.filter((pick) => pick.ready !== false).map(({ id, why }) => ({ id, why }));
  const awaiting = picks.filter((pick) => pick.ready === false).map(({ id, why }) => ({ id, why }));
  const missing = approved.length === 0 && awaiting.length === 0 && held.length === 0 && rejected.length === 0;
  return { kind, approved, awaiting, held, rejected, missing, note: unavailable ?? (missing ? "No library resource matches this description. Nothing else was substituted." : "") };
}

async function actorOffer(project: Project, query: string): Promise<ResourceOffer> {
  const suggested = await suggestCast(project, null, undefined, query);
  const actors = await listActors();
  const hit = (status: string) => actors.filter((actor) => actor.approval.status === status && scoreText(actorLine(actor), query, project.brandId) > 0).map((actor) => actor.id);
  const pending = hit("pending_review");
  const rejected = hit("rejected");
  const offer = splitPicks("actor", suggested.picks, [], rejected, suggested.unavailable);
  return {
    ...offer,
    awaiting: [...offer.awaiting, ...pending.map((id) => ({ id, why: "Waiting for approval." }))],
    missing: offer.approved.length === 0 && pending.length === 0 && rejected.length === 0,
  };
}

async function locationOffer(project: Project, query: string): Promise<ResourceOffer> {
  const suggested = await suggestLocations(project, null, undefined, undefined, query);
  const locations = await listLocations();
  const pending = locations.filter((location) => scoreText(locationLine(location), query, project.brandId) > 0 && location.plates.some((plate) => plate.status === "pending_review") && !location.plates.some((plate) => plate.status === "approved")).map((location) => location.profile.id);
  const rejected = locations.filter((location) => scoreText(locationLine(location), query, project.brandId) > 0 && location.plates.length > 0 && location.plates.every((plate) => plate.status === "rejected")).map((location) => location.profile.id);
  const offer = splitPicks("location", suggested.picks, [], rejected, suggested.unavailable);
  return { ...offer, awaiting: [...offer.awaiting, ...pending.filter((id) => !offer.awaiting.some((item) => item.id === id)).map((id) => ({ id, why: "A plate is waiting for approval." }))], missing: offer.approved.length === 0 && offer.awaiting.length === 0 && pending.length === 0 && rejected.length === 0 };
}

async function wardrobeOffer(query: string, projectId: string): Promise<ResourceOffer> {
  const suggested = await suggestOutfits(query, null, undefined, { projectId });
  const outfits = await listOutfits();
  const held = outfits.filter((outfit) => (outfit.hold || HELD_OUTFITS[outfit.id]) && scoreText(outfitLine(outfit), query, null) > 0).map((outfit) => outfit.id);
  const rejected = outfits.filter((outfit) => outfit.approval.status === "rejected" && scoreText(outfitLine(outfit), query, null) > 0).map((outfit) => outfit.id);
  return splitPicks("wardrobe", suggested.picks, held, rejected, suggested.unavailable);
}

async function propOffer(query: string, projectId: string): Promise<ResourceOffer> {
  const suggested = await suggestProps(query, null, undefined, projectId);
  const props = await listPropRefs();
  const held = props.filter((prop) => prop.hold && scoreText(propLine(prop), query, null) > 0).map((prop) => prop.id);
  const rejected = props.filter((prop) => prop.status === "rejected" && scoreText(propLine(prop), query, null) > 0).map((prop) => prop.id);
  return splitPicks("prop", suggested.picks, held, rejected, suggested.unavailable);
}
