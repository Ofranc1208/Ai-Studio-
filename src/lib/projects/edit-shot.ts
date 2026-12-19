/**
 * Per-shot storyboard edits: prompt, camera, timing and motion fields, and
 * "use this one" for a keyframe candidate. Older scene versions are never
 * overwritten: choosing one re-registers its exact bytes as the scene's next
 * version through the scene service, so approval resets the normal way.
 */
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 } from "@/lib/media/hash";
import { recipeInputsKept } from "@/lib/recipes/inputs";
import { loadRecipe } from "@/lib/recipes/load";
import { replaceSceneImage } from "@/lib/scenes/register";
import { readScene, sceneFile } from "@/lib/scenes/store";
import { resetFields } from "./baseline";
import { PlannedReferenceSchema, SHOT_LINKS, SHOT_ROLES, ShotStateSchema } from "@/lib/production/contract";
import { ShotLockPatchSchema } from "./continuity";
import { resolveRef } from "./refs";
import { TECHNIQUES, type AssetRef, type Project, type Shot, type Take } from "./schema";
import { refuseCoveredCut } from "@/lib/platforms/youtube-shorts/production-manager/guard";
import { findShot, replaceShot } from "./shots";
import { readProject, writeProject } from "./store";

export const ShotPatchSchema = z
  .object({
    beat: z.string().max(200),
    durationS: z.number().positive().max(120),
    technique: z.enum(TECHNIQUES),
    onScreenText: z.string().max(400),
    camera: z.object({ size: z.string().max(200), angle: z.string().max(200), move: z.string().max(400) }),
    imagePrompt: z.string().max(6000),
    motionPrompt: z.string().max(6000),
    movement: z.enum(["calm", "natural", "expressive"]),
    negativePrompt: z.string().max(2000),
    notes: z.string().max(8000),
    motionRecipeId: z.string().nullable(),
    recipe: z.object({ id: z.string().min(1), inputs: z.record(z.unknown()).default({}) }).nullable(),
    lineIds: z.array(z.string()),
    claimIds: z.array(z.string()),
    /** Continuity locks (actor on/off, wardrobe, set, props, lighting, pose); merged into the shot's lock. */
    lock: ShotLockPatchSchema,
    /** Production contract fields (production/contract.ts). */
    sceneId: z.string().max(80).nullable(),
    role: z.enum(SHOT_ROLES),
    link: z.enum(SHOT_LINKS),
    state: z.object({ start: ShotStateSchema, end: ShotStateSchema }).partial(),
    performance: z.string().max(400),
    clipS: z.number().positive().max(60).nullable(),
    references: z.array(PlannedReferenceSchema).max(6).nullable(),
    /** Other cast members in frame. */
    with: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).max(3),
    /** Put the Director's value back for these fields (applied after the other fields). */
    reset: z.array(z.string()).min(1),
  })
  .partial()
  .strict();
export type ShotPatch = z.infer<typeof ShotPatchSchema>;

export async function patchShot(projectId: string, shotId: string, raw: unknown, at = new Date().toISOString()): Promise<Project> {
  const patch = ShotPatchSchema.parse(raw);
  const p = await readProject(projectId);
  const shot = findShot(p, shotId);
  if (patch.recipe) loadRecipe(patch.recipe.id);
  if (patch.motionRecipeId) loadRecipe(patch.motionRecipeId);
  const { reset, with: withCast, state, ...fields } = patch;
  if (fields.sceneId && !p.storyScenes.some((x) => x.id === fields.sceneId)) throw new StudioError("validation", `Scene ${fields.sceneId} is not in the plan.`);
  if (fields.recipe) {
    const kept = recipeInputsKept(fields.recipe.id, fields.recipe.inputs, p.format);
    fields.recipe = { id: fields.recipe.id, inputs: kept.inputs };
  }
  let next: Shot = {
    ...shot,
    ...fields,
    camera: fields.camera ?? shot.camera,
    lock: { ...shot.lock, ...(fields.lock ?? {}) },
    state: { start: state?.start ?? shot.state.start, end: state?.end ?? shot.state.end },
    refs: withCast ? { ...shot.refs, with: withCast } : shot.refs,
  };
  if (reset) {
    try {
      next = resetFields(next, reset);
    } catch (e) {
      throw new StudioError("validation", e instanceof Error ? e.message : String(e));
    }
  }
  return writeProject(replaceShot(p, next, at, reset ? `shot_reset ${shotId} ${reset.join(",")}` : `shot_edited ${shotId} ${Object.keys(patch).join(",")}`));
}

/** Is this candidate what the shot uses now? (scene: same bytes as the current version; file: same file). */
export function candidateInUse(shot: Shot, cand: Take, currentSceneSha: string | null): boolean {
  const s = shot.startImage;
  if (!s) return false;
  if (cand.kind === "file") return s.kind === "file" && s.file === cand.file;
  return s.kind === "scene" && s.id === cand.id && currentSceneSha !== null && currentSceneSha === cand.sha256;
}

export async function chooseCandidate(projectId: string, shotId: string, takeId: string, by: string, at = new Date().toISOString()): Promise<Project> {
  await refuseCoveredCut(projectId, shotId);
  const p = await readProject(projectId);
  const shot = findShot(p, shotId);
  const cand = shot.candidates.find((c) => c.takeId === takeId);
  if (!cand) throw new StudioError("validation", `Shot ${shotId} has no candidate ${takeId}.`);
  if (cand.kind === "file") {
    const ref: AssetRef = { kind: "file", id: null, file: cand.file, sha256: cand.sha256, version: null, note: cand.note };
    const r = await resolveRef(p.id, ref);
    if (r.checks.some((c) => !c.ok)) throw new StudioError("validation", r.checks.map((c) => c.reason).join("; "));
    return writeProject(replaceShot(p, { ...shot, startImage: ref }, at, `candidate_used ${shotId} ${takeId} by ${by}`));
  }
  if (cand.kind !== "scene" || !cand.id || !cand.file || !cand.version) throw new StudioError("validation", `Candidate ${takeId} is not a scene image.`);
  const scene = await readScene(cand.id);
  let detail = `v${scene.version} already`;
  if (scene.image.sha256 !== cand.sha256) {
    const bytes = await readFile(sceneFile(cand.id, cand.file));
    if (cand.sha256 && sha256(bytes) !== cand.sha256) throw new StudioError("validation", `${cand.file} changed since it was generated.`);
    const generation = {
      ...scene.generation,
      workflowFile: null,
      prompt: cand.note || scene.generation.prompt,
      seed: cand.seed,
      recipeId: cand.recipeId,
      recipeFingerprint: cand.recipeFingerprint,
      settings: { ...scene.generation.settings, promptId: cand.promptId, restoredFrom: `v${cand.version}`, restoredBy: by },
    };
    const restored = await replaceSceneImage(cand.id, { bytes, name: cand.file }, generation, { experimental: cand.experimental }, at);
    detail = `v${cand.version} restored as v${restored.version}`;
  }
  const startImage: AssetRef = { kind: "scene", id: cand.id, file: null, sha256: null, version: null, note: "" };
  return writeProject(replaceShot(p, { ...shot, startImage }, at, `candidate_used ${shotId} ${takeId} (${detail}) by ${by}`));
}

/** Image recipes a shot's keyframe can use (the shot page offers these). */
export const KEYFRAME_RECIPES = ["z-image-turbo-portrait", "qwen-image-edit-2511-reference", "z-image-turbo-facelock-inpaint"];
