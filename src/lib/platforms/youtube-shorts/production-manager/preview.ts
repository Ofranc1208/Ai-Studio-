/**
 * Production read for the Shorts screen.
 * Purpose: show the compiler output and warn when a recipe cannot follow a named movement.
 * Inputs: the project and the shots already listed for the screen.
 * Outputs: a motion warning per shot. Picture plans are inspectPictures.
 * Dependencies: the existing compiler, the keyframe planner, and the shared motion library.
 * Side effects: none. Does not start a GPU job.
 * Consumers: the Shorts screen read.
 * Must not: invent a visual or motion idea, or approve a file.
 * Tests: the cross-department Shorts fixture.
 */
import { resolveMotion } from "@/lib/library/motion";
import { applyMotionControl, MOTION_UNSUPPORTED } from "@/lib/production/compiler";
import { loadFacts, planKeyframe } from "@/lib/production/plan";
import { loadRecipe } from "@/lib/recipes/load";
import { motionControlFor } from "@/lib/projects/motion";
import type { Project } from "@/lib/projects/schema";
import { feasibilityLimits, requirementsFrom, type PictureInput } from "./requirements";
import { labelFor, readPrep } from "./prep";
import { letteringMode, missingRequiredSlots, placePromptNote, requiredImages } from "./picture-fit";

export async function productionPreview(shots: Array<{ id: string; motionId: string; motionRecipeId: string | null }>) {
  return Promise.all(shots.map(async (shot) => {
    if (!shot.motionId) return { id: shot.id, motionWarning: "", motionPreview: "" };
    const resolved = await resolveMotion(shot.motionId);
    const control = motionControlFor(resolved?.workflows ?? [], shot.motionRecipeId || "ltx-2.5-i2v");
    const notes = applyMotionControl([], control);
    return {
      id: shot.id,
      motionWarning: notes.includes(MOTION_UNSUPPORTED) ? MOTION_UNSUPPORTED : "",
      motionPreview: resolved?.file ?? "",
    };
  }));
}

/** The still recipe the story writer already uses when a shot has none. An empty image prompt is planned from the shot note. Inspection does not save either change. */
export function shotWithStillRecipe<T extends { recipe: { id: string; inputs: Record<string, unknown> } | null; imagePrompt?: string; notes?: string }>(project: { format: { width: number; height: number } }, shot: T): T {
  const recipe = shot.recipe?.id ? shot.recipe : { id: "z-image-turbo-portrait", inputs: { width: Math.ceil(project.format.width / 16) * 16, height: Math.ceil(project.format.height / 16) * 16 } };
  const imagePrompt = shot.imagePrompt?.trim() ? shot.imagePrompt : (shot.notes?.trim() ?? "");
  if (shot.recipe?.id && imagePrompt === (shot.imagePrompt ?? "")) return shot;
  return { ...shot, recipe, imagePrompt };
}

/** Compiler read for one picture. It does not write a record and it does not start a GPU job. */
export async function inspectPictures(project: Project, pictures: PictureInput[], stale: boolean) {
  const requirements = requirementsFrom(pictures, project.shots);
  const facts = await loadFacts(project).catch(() => ({ actors: [], locations: [] }));
  return Promise.all(pictures.map(async (picture) => {
    const rows = requirements.filter((row) => row.shotIds.some((id) => picture.shotIds.includes(id)));
    const primary = project.shots.find((shot) => shot.id === picture.shotIds[0]);
    const limits = feasibilityLimits({
      multiPerson: rows.some((row) => row.multiPerson),
      lettering: rows.some((row) => row.lettering),
      unresolved: rows.some((row) => row.relation === "unresolved"),
      missingPerson: rows.some((row) => row.kind === "person") && !picture.shotIds.some((id) => project.shots.find((shot) => shot.id === id)?.refs.characterId),
      stale,
    });
    if (!primary) return { shotIds: picture.shotIds, stillOrMotion: picture.stillOrMotion, limits: [...limits, "That shot is not on the timeline."], recipe: null, references: [], prompt: "", negative: "", negativeSupported: false, seed: null, resolution: { width: project.format.width, height: project.format.height }, values: {} };
    try {
      const plan = await planKeyframe(project, shotWithStillRecipe(project, primary), facts);
      const manifest = loadRecipe(plan.recipe.id).manifest;
      const width = typeof plan.values.width === "number" ? plan.values.width : project.format.width;
      const height = typeof plan.values.height === "number" ? plan.values.height : project.format.height;
      const prep = await readPrep(project.id);
      const mode = letteringMode(picture);
      const place = placePromptNote(picture);
      const referenceBlock = missingRequiredSlots({
        recipeId: plan.recipe.id,
        required: requiredImages(picture, primary),
        slots: plan.references.slots,
        dropped: plan.references.dropped,
      });
      const fit = [
        place,
        referenceBlock,
        mode === "perspective" ? "No supported studio workflow places that text." : null,
        mode === "flat" && !labelFor(prep, picture.shotIds) ? "Confirm the label box on the output frame." : null,
      ].filter((item): item is string => Boolean(item));
      return {
        shotIds: picture.shotIds,
        stillOrMotion: picture.stillOrMotion,
        limits: [...limits, ...plan.references.conflict, ...fit],
        recipe: { id: plan.recipe.id, version: plan.recipe.version, fingerprint: plan.recipe.fingerprint, modelIds: manifest.modelIds, why: plan.route.why },
        references: plan.references.slots.map((slot) => ({ key: slot.key, source: slot.source, id: slot.id, label: slot.label })),
        dropped: plan.references.dropped,
        prompt: plan.compiled.image,
        negative: manifest.targets.negative ? plan.compiled.negative : "",
        negativeSupported: Boolean(manifest.targets.negative),
        seed: typeof primary.recipe?.inputs.seed === "number" ? primary.recipe.inputs.seed : null,
        resolution: { width, height },
        values: plan.values,
      };
    } catch (error) {
      return {
        shotIds: picture.shotIds,
        stillOrMotion: picture.stillOrMotion,
        limits: [...limits, error instanceof Error ? error.message : "The compiler could not prepare this picture."],
        recipe: null,
        references: [],
        prompt: "",
        negative: "",
        negativeSupported: false,
        seed: null,
        resolution: { width: project.format.width, height: project.format.height },
        values: {},
      };
    }
  }));
}
