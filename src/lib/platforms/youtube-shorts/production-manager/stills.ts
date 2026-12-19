/**
 * One still for one picture.
 * Purpose: coordinate the existing keyframe or text-card path, then point every shot in the picture at one project file.
 * Inputs: the accepted pictures, the owner's generate request, and optional test doubles.
 * Outputs: the updated project.
 * Dependencies: generate.ts, the text-card composer, and the library offer.
 * Side effects: one image file and one project write, after the visual revision is checked again. A test double can replace either.
 * Consumers: the story route.
 * Must not: approve the image, submit a second job for the same picture, replace an approved still, or write a partial picture.
 * Tests: phases.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { reviewSharedStartImage } from "@/lib/projects/review";
import { loadFacts, planKeyframe } from "@/lib/production/plan";
import type { Project, Shot, Take } from "@/lib/projects/schema";
import { readProject, writeProject } from "@/lib/projects/store";
import { offerBlock } from "./picture-action";
import { letteringMode, missingRequiredSlots, peopleIn, placePromptNote, requiredImages } from "./picture-fit";
import { labelFor, prepMismatch, readPrep } from "./prep";
import { offerRequirement, type ResourceKind, type ResourceOffer } from "./resources";
import { shotWithStillRecipe } from "./preview";
import { quotedText, requirementsFrom, stillRevisionNote, type PictureInput, type Requirement } from "./requirements";
import { commitStill, imageApproved, writeRecoveredStill, type SaveProject } from "./stills-files/commit";
import { composeCard, renderPictureFile, type StillFile } from "./stills-files/render";

export { adoptRecoveredStill, readRecoveredStill } from "./stills-files/commit";
const running = new Set<string>();
const tails = new Map<string, Promise<void>>();

type ShotPick = { id: string; refs: { characterId: string | null; with: string[] }; lock: { setId: string | null; wardrobe: string | null; props: string[] | null } };

function exclusive<T>(projectId: string, job: () => Promise<T>): Promise<T> {
  const previous = tails.get(projectId) ?? Promise.resolve();
  const run = previous.then(job, job);
  tails.set(projectId, run.then(() => undefined, () => undefined));
  return run;
}

export function generationBlock(requirements: Requirement[], offers: ResourceOffer[], shots: ShotPick[], createMissing: boolean): string | null {
  for (const requirement of requirements) {
    const offer = offers.find((item) => item.kind === kindOf(requirement.kind));
    const blocked = offerBlock(requirement, offer, alreadyChosen(requirement, shots), createMissing);
    if (blocked) return blocked;
  }
  return null;
}

function kindOf(kind: Requirement["kind"]): ResourceKind {
  if (kind === "person") return "actor";
  if (kind === "place") return "location";
  if (kind === "wardrobe") return "wardrobe";
  return "prop";
}

function alreadyChosen(requirement: Requirement, shots: ShotPick[]): boolean {
  const named = shots.filter((shot) => requirement.shotIds.includes(shot.id));
  if (requirement.kind === "person") return named.some((shot) => shot.refs.characterId);
  if (requirement.kind === "place") return named.some((shot) => shot.lock.setId);
  if (requirement.kind === "wardrobe") return named.some((shot) => shot.lock.wardrobe);
  return named.some((shot) => (shot.lock.props ?? []).length > 0);
}

export async function generatePicture(projectId: string, input: {
  shotIds: string[];
  revision: string;
  pictures: PictureInput[];
  onScreen?: Array<{ id: string; onScreenText?: string }>;
  createMissing?: boolean;
  regenerate?: boolean;
  labelBox?: { xFrac: number; yFrac: number; wFrac: number; hFrac: number };
  produce?: () => Promise<StillFile & { sceneId?: string }>;
  save?: SaveProject;
  render?: (args: string[]) => Promise<void>;
  offers?: (kind: ResourceKind, query: string) => Promise<ResourceOffer>;
}) {
  const key = `${projectId}:${[...input.shotIds].sort().join(",")}`;
  if (running.has(key)) throw new StudioError("validation", "A still for this picture is already being prepared.");
  running.add(key);
  try {
    return await exclusive(projectId, () => preparePicture(projectId, input));
  } finally {
    running.delete(key);
  }
}

async function preparePicture(projectId: string, input: {
  shotIds: string[];
  revision: string;
  pictures: PictureInput[];
  onScreen?: Array<{ id: string; onScreenText?: string }>;
  createMissing?: boolean;
  regenerate?: boolean;
  labelBox?: { xFrac: number; yFrac: number; wFrac: number; hFrac: number };
  produce?: () => Promise<StillFile & { sceneId?: string }>;
  save?: SaveProject;
  render?: (args: string[]) => Promise<void>;
  offers?: (kind: ResourceKind, query: string) => Promise<ResourceOffer>;
}) {
  const wanted = [...input.shotIds].sort().join(",");
  if (!input.pictures.some((picture) => [...picture.shotIds].sort().join(",") === wanted)) {
    throw new StudioError("validation", "Those shots are not one picture. Nothing was saved.");
  }
  const project = await readProject(projectId);
  const shots = project.shots.filter((shot) => input.shotIds.includes(shot.id));
  if (shots.length !== input.shotIds.length) throw new StudioError("validation", "That shot is not on this project.");
  if (shots.some((shot) => imageApproved(shot))) throw new StudioError("validation", "An approved still is on this picture. Nothing was replaced.");
  const note = stillRevisionNote(input.revision);
  if (!input.regenerate && shots.every((shot) => shot.startImage?.note.includes(note))) {
    throw new StudioError("validation", "This picture already has a still for this visual revision. Nothing was submitted.");
  }
  const requirements = requirementsFrom(input.pictures, input.onScreen ?? []).filter((row) => row.shotIds.some((id) => input.shotIds.includes(id)));
  const relevant = requirements.filter((row) => input.shotIds.every((id) => row.shotIds.includes(id)) || row.shotIds.some((id) => input.shotIds.includes(id)));
  const picture = input.pictures.find((item) => [...item.shotIds].sort().join(",") === wanted);
  if (picture && (peopleIn(picture.person).length > 1 || relevant.some((row) => row.multiPerson))) {
    throw new StudioError("validation", "This workflow keeps one person. Both roles stay prepared. Nothing was generated.");
  }
  const prep = await readPrep(projectId);
  const mismatch = prepMismatch(project, prep, input.shotIds);
  if (mismatch) throw new StudioError("validation", mismatch);
  const mode = picture ? letteringMode(picture) : "none";
  if (mode === "perspective") throw new StudioError("validation", "No supported studio workflow places that text. Nothing was generated.");
  const ask = input.offers ?? ((kind, query) => offerRequirement(projectId, kind, query));
  const offers: ResourceOffer[] = [];
  for (const requirement of relevant) {
    if (mode === "card" && requirement.lettering && requirement.kind === "object") continue;
    offers.push(await ask(kindOf(requirement.kind), requirement.text));
  }
  const blocked = generationBlock(relevant, offers, shots, Boolean(input.createMissing));
  if (blocked) throw new StudioError("validation", blocked);
  const save = input.save ?? writeProject;
  if (mode === "card") {
    await composeCard(project, input.shotIds, input.revision, relevant, save, input.render);
    return readProject(projectId);
  }
  if (!input.produce) await assertPictureSlots(project, input.shotIds, picture);
  const primary = input.shotIds[0]!;
  const box = mode === "flat" ? input.labelBox ?? labelFor(prep, input.shotIds) : null;
  if (mode === "flat" && !box) throw new StudioError("validation", "Confirm the label box on the output frame. Nothing was generated.");
  let produced: StillFile & { candidate?: Take | null; recipe?: Shot["recipe"] | null; imagePrompt?: string; sceneId?: string };
  try {
    produced = input.produce
      ? await input.produce()
      : await renderPictureFile(projectId, primary, input.shotIds, input.revision, {
        blankLabel: mode === "flat",
        label: box ? { text: quotedOverlay(relevant), box, width: project.format.width, height: project.format.height } : undefined,
        render: input.render,
      });
  } catch (error) {
    throw error;
  }
  try {
    await commitStill(projectId, input.shotIds, input.revision, quotedOverlay(relevant), produced.file, produced.sha256, {
      candidate: produced.candidate ?? null,
      recipe: produced.recipe ?? null,
      imagePrompt: produced.imagePrompt,
    }, save);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The picture was not saved.";
    if (produced.sceneId) {
      await writeRecoveredStill(projectId, { sceneId: produced.sceneId, shotIds: input.shotIds, revision: input.revision, file: produced.file, sha256: produced.sha256 });
      throw new StudioError("validation", `${message} Scene ${produced.sceneId} was kept and can be adopted. The picture was not saved.`);
    }
    throw error;
  }
  return readProject(projectId);
}

/** Attach a still that was rendered and then failed to save. It stays pending and does not replace an approved file. */
/** One owner decision for every shot in the picture. A different file on any shot writes nothing. */
export async function reviewPicture(projectId: string, shotIds: string[], pictures: PictureInput[], input: { decision: "approve" | "reject"; by: string }) {
  const wanted = [...shotIds].sort().join(",");
  const match = pictures.some((picture) => [...picture.shotIds].sort().join(",") === wanted);
  if (!match) throw new StudioError("validation", "Those shots are not one picture. Nothing was saved.");
  return reviewSharedStartImage(projectId, shotIds, input);
}

function quotedOverlay(requirements: Requirement[]): string {
  return requirements.filter((row) => row.lettering).map((row) => quotedText(row.text)).filter(Boolean).join(" ");
}

async function assertPictureSlots(project: Project, shotIds: string[], picture: PictureInput | undefined) {
  const primary = project.shots.find((shot) => shot.id === shotIds[0]);
  if (!primary || !picture) return;
  const facts = await loadFacts(project).catch(() => ({ actors: [], locations: [] }));
  const plan = await planKeyframe(project, shotWithStillRecipe(project, primary), facts);
  const block = missingRequiredSlots({
    recipeId: plan.recipe.id,
    required: requiredImages(picture, primary),
    slots: plan.references.slots,
    dropped: plan.references.dropped,
  });
  if (block) throw new StudioError("validation", block);
  const place = placePromptNote(picture);
  if (place && plan.references.slots.some((slot) => slot.source === "location-plate")) {
    throw new StudioError("validation", `${plan.recipe.id} was not supposed to receive the plate on this close shot. Nothing was generated.`);
  }
}

