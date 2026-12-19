/**
 * The preparation record for one accepted visual direction.
 * Purpose: link recurring roles, record a selection, and copy it onto shot locks.
 * Inputs: the accepted pictures, eligible candidate ids, and an optional chat function.
 * Outputs: platforms/youtube-shorts/production-prep.v1.json.
 * Dependencies: the project store and the existing resource binder.
 * Side effects: one prep file and, when a selection is ready, shot locks. Does not generate or approve.
 * Consumers: the story route and the still coordinator.
 * Must not: invent an id, approve an asset, or hold the project lock during a model call.
 * Tests: prep.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import type { Chat } from "@/lib/director/llm";
import { sha256 } from "@/lib/media/hash";
import { effectiveApproval } from "@/lib/quality/approval";
import { IMAGE_PIN } from "@/lib/projects/refs";
import type { Project } from "@/lib/projects/schema";
import { updateLocked } from "@/lib/projects/store";
import { SHORTS_BRIEF_MODEL } from "@/lib/director/llm-files/routing";
import { bindResource } from "./assign";
import { peopleIn } from "./picture-fit";
import { PREP_INSTRUCTIONS } from "./prep-instructions";
import { offerRequirement } from "./resources";
import { quotedText, type PictureInput, type ResourceNeed } from "./requirements";
import { rolesFrom, validateResponse } from "./prep-files/response";
import { PREP_SCHEMA, readPrep, writePrep, type Candidate, type Occurrence, type PrepKind, type PrepRecord } from "./prep-files/record";

export { confirmLabel, labelFor, markRolePending, overrideRole, readPrep } from "./prep-files/record";
export type { Candidate, Occurrence, PrepRecord, PrepRole } from "./prep-files/record";

type CandidateSource = (occurrence: Occurrence) => Promise<Candidate[]>;

export function occurrencesFrom(pictures: PictureInput[]): Occurrence[] {
  const out: Occurrence[] = [];
  const push = (kind: PrepKind, text: string, need: ResourceNeed, shotIds: string[]) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    out.push({ index: out.length, kind, shotIds: [...shotIds], text: trimmed, need });
  };
  for (const picture of pictures) {
    for (const person of peopleIn(picture.person)) push("person", person, picture.personNeed, picture.shotIds);
    push("place", picture.place, picture.placeNeed, picture.shotIds);
    push("wardrobe", picture.wardrobe, picture.wardrobeNeed, picture.shotIds);
    if (picture.object.trim()) {
      const quoted = quotedText(picture.object);
      const card = /\b(card|title|caption)\b/i.test(picture.object);
      if (card) push("lettering", quoted || picture.object, picture.objectNeed, picture.shotIds);
      else {
        push("object", picture.object, picture.objectNeed, picture.shotIds);
        if (quoted) push("lettering", quoted, picture.objectNeed, picture.shotIds);
      }
    }
  }
  return out;
}

function digest(value: unknown): string {
  return sha256(JSON.stringify(value));
}

async function defaultCandidates(projectId: string, occurrence: Occurrence): Promise<Candidate[]> {
  if (occurrence.kind === "lettering") return [];
  const kind = occurrence.kind === "person" ? "actor" : occurrence.kind === "place" ? "location" : occurrence.kind === "wardrobe" ? "wardrobe" : "prop";
  const offer = await offerRequirement(projectId, kind, occurrence.text);
  return [
    ...offer.approved.map((item) => ({ id: item.id, line: item.why, standing: "approved" as const })),
    ...offer.awaiting.map((item) => ({ id: item.id, line: item.why, standing: "pending" as const })),
  ];
}


/** The exact user string sent to shortsProduction. The reserve prices this string, not a shorter stand-in. */
export async function preparationRequest(projectId: string, revision: string, pictures: PictureInput[], candidates?: CandidateSource) {
  const occurrences = occurrencesFrom(pictures);
  const source = candidates ?? ((occurrence: Occurrence) => defaultCandidates(projectId, occurrence));
  const lists = await Promise.all(occurrences.map((occurrence) => source(occurrence)));
  return { occurrences, candidates: lists, user: JSON.stringify({ revision, occurrences, candidates: lists }) };
}

export async function prepareProduction(projectId: string, input: {
  revision: string;
  pictures: PictureInput[];
  chat?: Chat | null;
  candidates?: CandidateSource;
  request?: { occurrences: Occurrence[]; candidates: Candidate[][]; user: string };
}): Promise<PrepRecord> {
  const request = input.request ?? await preparationRequest(projectId, input.revision, input.pictures, input.candidates);
  const occurrences = request.occurrences;
  const candidates = request.candidates;
  const hash = digest({
    occurrences: occurrences.map(({ kind, text, need, shotIds }) => ({ kind, text, need, shotIds })),
    candidates: candidates.map((list) => list.map((candidate) => ({ id: candidate.id, standing: candidate.standing ?? "approved" }))),
  });
  const previous = await readPrep(projectId);
  if (previous?.modelId && previous.inputHash === hash && previous.revision === input.revision) return previous;
  let parsed: ReturnType<typeof validateResponse> = null;
  if (input.chat) {
    const raw = await input.chat(PREP_INSTRUCTIONS, request.user);
    parsed = validateResponse(raw, occurrences, candidates, previous?.splits ?? []);
  }
  if (input.chat && !parsed && previous) {
    throw new StudioError("validation", "The preparation reply could not be used. The last preparation was kept. Nothing was saved.");
  }
  const roles = rolesFrom(occurrences, parsed, candidates, previous);
  const pictures = input.pictures.map((picture) => {
    const libraryIds = roles.filter((role) => role.selection?.libraryId && role.occurrences.some((item) => item.shotIds.join(",") === picture.shotIds.join(","))).map((role) => role.selection!.libraryId!);
    const prior = previous?.pictures.find((item) => item.shotIds.join(",") === picture.shotIds.join(","));
    const stale = Boolean(prior && prior.libraryIds.join(",") !== libraryIds.join(",") && prior.libraryIds.length > 0);
    return { shotIds: picture.shotIds, libraryIds, stale };
  });
  const record: PrepRecord = {
    schema: PREP_SCHEMA,
    revision: input.revision,
    inputHash: hash,
    modelId: parsed ? SHORTS_BRIEF_MODEL : null,
    stale: pictures.some((picture) => picture.stale),
    roles,
    response: parsed,
    pictures,
    labels: previous?.labels ?? [],
    splits: previous?.splits ?? [],
  };
  await writePrep(projectId, record);
  await applyPrepToShots(projectId, input.revision);
  return record;
}

/** Copy selections onto shot locks. An effectively approved still is left as it is. */
export async function applyPrepToShots(projectId: string, revision: string): Promise<Project> {
  const prep = await readPrep(projectId);
  if (!prep) throw new Error("Prepare the storyboard before copying selections.");
  return updateLocked(projectId, (project) => {
    let next = project;
    for (const role of prep.roles) {
      const libraryId = role.selection?.libraryId;
      if (!libraryId || role.kind === "lettering") continue;
      const shotIds = [...new Set(role.occurrences.flatMap((item) => item.shotIds))].filter((id) => {
        const shot = next.shots.find((item) => item.id === id);
        if (!shot?.startImage) return true;
        return effectiveApproval(shot.imageApproval, { [IMAGE_PIN]: shot.startImage.sha256 ?? "" }).status !== "approved";
      });
      if (shotIds.length === 0) continue;
      const patch = role.kind === "person" ? { actorId: libraryId }
        : role.kind === "place" ? { setId: libraryId }
          : role.kind === "wardrobe" ? { wardrobe: libraryId }
            : { propIds: [libraryId] };
      next = bindResource(next, { shotIds, visualRevision: revision, ...patch });
    }
    return next;
  });
}

export function prepMismatch(project: Project, prep: PrepRecord | null, shotIds: string[]): string | null {
  if (!prep) return null;
  for (const role of prep.roles) {
    const libraryId = role.selection?.libraryId;
    if (!libraryId || role.kind === "lettering") continue;
    for (const shot of project.shots) {
      if (!shotIds.includes(shot.id) || !role.occurrences.some((item) => item.shotIds.includes(shot.id))) continue;
      const mismatch = role.kind === "person" ? shot.refs.characterId !== libraryId
        : role.kind === "place" ? shot.lock.setId !== libraryId
          : role.kind === "wardrobe" ? shot.lock.wardrobe !== libraryId
            : !(shot.lock.props ?? []).includes(libraryId);
      if (mismatch) return "The shot lock does not match the preparation record. Run Prepare again. Nothing was generated.";
    }
  }
  return null;
}

