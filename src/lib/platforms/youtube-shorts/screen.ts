/**
 * The read model for the seven Shorts steps.
 * Purpose: join the story view with the production preview. It does not decide creative content.
 * Inputs: a project id.
 * Outputs: the screen payload.
 * Dependencies: the Head of Story read and the Production Manager preview.
 * Side effects: none.
 * Consumers: the story route.
 * Must not: call a model or start a GPU job.
 * Tests: the cross-department Shorts fixture.
 */
import { StudioError } from "@/lib/comfy/errors";
import { textReserveUsd } from "@/lib/cost/reserve";
import { JOB_LIMITS, SHORTS_BRIEF_MODEL } from "@/lib/director/llm";
import { loadFacts } from "@/lib/production/plan";
import { shotFreshness } from "@/lib/projects/freshness";
import { readProject } from "@/lib/projects/store";
import type { Shot } from "@/lib/projects/schema";
import { readShortsStory } from "./head-of-story/story";
import { readShortsBrief } from "./head-of-story/store";
import { pictureDecision } from "./production-manager/picture-action";
import { readRecoveredStill } from "./production-manager/stills";
import { preparationRequest, readPrep } from "./production-manager/prep";
import { PREP_INSTRUCTIONS, SHORTS_PRODUCTION_ACCEPTED } from "./production-manager/prep-instructions";
import { inspectPictures, productionPreview } from "./production-manager/preview";
import { motionBlock } from "./production-manager/handoff";
import { groupRequirements, pictureStatus, visibleRequirements, type PictureInput, type Requirement } from "./production-manager/requirements";
import { pictureNote, visualProblems } from "./visual-director/contract";
import { readVisualRecord, visualDirectionCurrent, visualStaleReason } from "./visual-director/plan";

export async function readShortsScreen(projectId: string) {
  const [view, project] = await Promise.all([readShortsStory(projectId), readProject(projectId)]);
  const preview = await productionPreview(view.shots);
  const byId = new Map(preview.map((shot) => [shot.id, shot]));
  const [record, brief] = await Promise.all([readVisualRecord(projectId), readShortsBrief(projectId)]);
  const staleReason = record ? visualStaleReason(record, project, brief) : null;
  const applied = Boolean(record)
    && visualProblems(record!.proposal, project.shots).length === 0
    && record!.proposal.pictures.every((picture) => picture.shotIds.every((id) => project.shots.find((shot) => shot.id === id)?.notes === pictureNote(picture)));
  const handedOff = !staleReason && visualDirectionCurrent(project, record);
  const pictures = (record?.proposal.pictures ?? []) as PictureInput[];
  const requirements = visibleRequirements(handedOff, pictures, project.shots);
  const inspection = handedOff ? await inspectPictures(project, pictures, false) : [];
  const facts = handedOff && project.shots.some((shot) => shot.recipe && shot.candidates.length) ? await loadFacts(project).catch(() => null) : null;
  const stale = new Map<string, boolean>();
  if (facts) {
    for (const shot of project.shots) {
      if (!shot.recipe || shot.candidates.length === 0) continue;
      stale.set(shot.id, (await shotFreshness(project, shot, facts)).imageStale);
    }
  }
  const annotated = requirements.map((row) => ({ ...row, ...assignmentFor(row, project.shots) }));
  const groups = groupRequirements(annotated);
  const pictureCards = handedOff && record ? pictures.map((picture) => {
    const named = picture.shotIds.map((id) => project.shots.find((shot) => shot.id === id)).filter((shot): shot is Shot => Boolean(shot));
    const primary = named[0];
    const plan = inspection.find((row) => row.shotIds.join(",") === picture.shotIds.join(",")) ?? null;
    const status = pictureStatus(record.revision, named.map((shot) => ({ startImage: shot.startImage, imageApproval: shot.imageApproval, imageStale: stale.get(shot.id) ?? false })));
    const decision = pictureDecision(status, annotated.filter((row) => picture.shotIds.some((id) => row.shotIds.includes(id))).map((row) => ({
      id: row.id, text: row.text, kind: row.kind, relation: row.relation, lettering: row.lettering, multiPerson: row.multiPerson, chosen: row.chosen,
    })), {}, plan?.limits ?? []);
    return {
      shotIds: picture.shotIds,
      intent: picture.intent,
      framing: picture.framing,
      stillOrMotion: picture.stillOrMotion,
      status,
      action: decision.action,
      blocked: decision.blocked,
      imageFile: primary?.startImage?.kind === "file" ? primary.startImage.file : null,
      promptId: (primary?.candidates ?? []).at(-1)?.promptId ?? null,
      history: (primary?.candidates ?? []).map((candidate) => ({ takeId: candidate.takeId, at: candidate.at, recipeId: candidate.recipeId, seed: candidate.seed, promptId: candidate.promptId })),
      inspection: plan,
    };
  }) : [];
  const motionPictures = pictures.filter((picture) => picture.stillOrMotion === "motion");
  const motionReasons = motionPictures.flatMap((picture) => picture.shotIds.map((id) => {
    const shot = project.shots.find((item) => item.id === id);
    return shot ? motionBlock(shot, record?.revision ?? "") : null;
  })).filter((reason): reason is string => Boolean(reason));
  const motionWaiting = motionReasons.length;
  const motionHanded = motionPictures.flatMap((picture) => picture.shotIds).filter((id) => {
    const shot = project.shots.find((item) => item.id === id);
    return shot && (shot.technique === "broll-i2v" || shot.technique === "talking") && !motionBlock(shot, record?.revision ?? "");
  }).length;
  const preparationStarted = Boolean(record) && project.shots.some((shot) => shot.lock.visualRevision === record!.revision);
  const prep = handedOff ? await readPrep(projectId) : null;
  const modelWaiting = Boolean(handedOff && SHORTS_PRODUCTION_ACCEPTED && prep && !prep.modelId && record);
  const reserveUsd = modelWaiting && record ? textReserveUsd("openai", SHORTS_BRIEF_MODEL, PREP_INSTRUCTIONS, (await preparationRequest(projectId, record.revision, pictures)).user, JOB_LIMITS.shortsProduction.maxOutputTokens) : undefined;
  const recovered = handedOff ? await readRecoveredStill(projectId) : null;
  return {
    ...view,
    shots: view.shots.map((shot) => ({ ...shot, ...byId.get(shot.id) })),
    visualProposal: record ? { fresh: !staleReason, staleReason, applied, handedOff, proposal: record.proposal, representation: record.representation } : null,
    requirements: annotated,
    groups,
    pictures: pictureCards,
    inspection,
    preparationStarted,
    preparation: prep ? {
      stale: prep.stale,
      modelId: prep.modelId,
      roles: prep.roles.map((role) => ({
        id: role.id,
        kind: role.kind,
        text: role.occurrences.map((item) => item.text).join(" · "),
        shotIds: [...new Set(role.occurrences.flatMap((item) => item.shotIds))],
        standing: role.standing,
        libraryId: role.selection?.libraryId ?? null,
        reason: role.selection?.reason ?? role.slotNote,
        by: role.selection?.by ?? "",
        ownerOverride: role.ownerOverride,
      })),
    } : null,
    modelWaiting,
    reserveUsd,
    motionHandoff: { handed: motionHanded, waiting: motionWaiting, reasons: motionReasons },
    recoverable: recovered,
  };
}

/** The accepted visual revision, or a refusal that writes nothing. */
export async function currentHandoffRevision(projectId: string): Promise<string> {
  const [project, record] = await Promise.all([readProject(projectId), readVisualRecord(projectId)]);
  if (!record || !visualDirectionCurrent(project, record)) {
    throw new StudioError("validation", "Accept the current visual direction before preparing resources. Nothing was saved.");
  }
  return record.revision;
}

function assignmentFor(row: Requirement, shots: Shot[]): { chosen: boolean; chosenId: string | null; assignment: "selected" | "partial" | "none" } {
  const named = shots.filter((shot) => row.shotIds.includes(shot.id));
  const ids = named.map((shot) => {
    if (row.kind === "person") return shot.refs.characterId;
    if (row.kind === "place") return shot.lock.setId;
    if (row.kind === "wardrobe") return shot.lock.wardrobe || null;
    const props = shot.lock.props ?? [];
    return props.length ? props.join(",") : null;
  });
  const present = ids.filter((id): id is string => Boolean(id));
  if (present.length === 0) return { chosen: false, chosenId: null, assignment: "none" };
  const unique = [...new Set(present)];
  if (unique.length === 1 && present.length === named.length) return { chosen: true, chosenId: unique[0]!, assignment: "selected" };
  return { chosen: present.length > 0, chosenId: unique.length === 1 ? unique[0]! : null, assignment: "partial" };
}
