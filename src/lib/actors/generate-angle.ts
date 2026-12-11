/** Generates one reference angle from the master on the GPU. Reading, choosing and reviewing angles live in angles.ts. */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { runWorkflow, uniqueUploadName, uploadUnique } from "@/lib/comfy/jobs";
import { flipImage } from "@/lib/media/normalize";
import { loadRecipe } from "@/lib/recipes/load";
import { holdGpu } from "@/lib/projects/gpu-lock";
import { assertLicensed, assertModelFiles, assertQueueIdle, assertRecipeActive } from "@/lib/recipes/preflight";
import { patchWorkflow } from "@/lib/recipes/validate";
import { addAngleVersion, masterOf } from "./angles";
import { ANGLES, type Angle } from "./schema";
import { readActor } from "./store";

export const ANGLE_RECIPE = "qwen-image-edit-2511-reference";
const TIMEOUT_MS = 10 * 60_000;

const KEEP = "Keep exactly the same person: same face, skin, hair, clothing and plain light-grey studio background, same soft even lighting. Keep the real skin texture, pores, freckles, age lines and under-eye shadows exactly as in the reference; do not smooth, retouch, de-age or beautify. Photorealistic, no text, no logos.";
/** What changes per angle. "Left/right" are in the frame (the side of the picture the face points to), so they cannot be misread. */
export const ANGLE_PROMPTS: Record<Angle, string> = {
  front: `Show this person straight-on from the front, shoulders square to the camera, looking into the lens, relaxed neutral closed mouth, head and shoulders. ${KEEP}`,
  threeQuarterLeft: `Show this person in a three-quarter view: head and shoulders turned about 45 degrees so the face points toward the left side of the frame, eyes toward the camera, relaxed neutral expression, head and shoulders. ${KEEP}`,
  threeQuarterRight: `Show this person in a three-quarter view: head and shoulders turned about 45 degrees so the face points toward the right side of the frame, eyes toward the camera, relaxed neutral expression, head and shoulders. ${KEEP}`,
  profile: `Show this person in a pure side profile, head and shoulders turned 90 degrees so the face points toward the left side of the frame, relaxed neutral expression. ${KEEP}`,
  back: `Show this person from directly behind: back of the head, hair and shoulders, facing away from the camera, head and shoulders. ${KEEP}`,
  fullBody: `Show this person as a full-body standing shot from head to feet, arms relaxed at the sides, facing the camera, wearing the same top with plain trousers and simple shoes, feet visible on a plain light-grey studio floor. ${KEEP}`,
  fullBodyLeft: `Side view facing LEFT. Show this person in a pure side profile as a full-body standing shot from head to feet: the whole body turned 90 degrees so the nose, chest and toes point toward the left edge of the frame and the back faces the right edge, arms relaxed at the sides, wearing the same top with plain trousers and simple shoes, feet visible on a plain light-grey studio floor. ${KEEP}`,
  fullBodyRight: `Side view facing RIGHT. Show this person in a pure side profile as a full-body standing shot from head to feet: the whole body turned 90 degrees so the nose, chest and toes point toward the right edge of the frame and the back faces the left edge, arms relaxed at the sides, wearing the same top with plain trousers and simple shoes, feet visible on a plain light-grey studio floor. ${KEEP}`,
};

/**
 * Angles made by mirroring: Qwen-Image-Edit-2511 almost always turns full-body
 * side views to face the right of the frame, whatever the prompt says. So the
 * left side is generated from the MIRRORED master with the right-side prompt,
 * and the output is mirrored back. The model still sees only the master.
 */
export const MIRRORED_FROM: Partial<Record<Angle, Angle>> = { fullBodyLeft: "fullBodyRight" };
export const MIRROR_NOTE = "[mirrored master -> right-side prompt -> mirrored back] ";

export type AngleRequest = { angle: Angle; dryRun?: boolean; seed?: number; prompt?: string };

/** Generate one angle from the master only. dryRun returns the exact graph and prompt without touching ComfyUI. */
export async function generateAngle(actorId: string, req: AngleRequest) {
  if (!(ANGLES as readonly string[]).includes(req.angle)) throw new StudioError("validation", `Unknown angle ${req.angle}.`);
  const actor = await readActor(actorId);
  const master = await masterOf(actor);
  const r = loadRecipe(ANGLE_RECIPE);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  const mirror = MIRRORED_FROM[req.angle] && !req.prompt?.trim() ? MIRRORED_FROM[req.angle]! : null;
  const prompt = req.prompt?.trim() || ANGLE_PROMPTS[mirror ?? req.angle];
  const seed = req.seed ?? Math.floor(Math.random() * 2 ** 32);
  const tag = `${actor.id}-${req.angle}-${Date.now().toString(36)}`;
  const filenamePrefix = `studio/actors/${actor.id}/${tag}`;
  if (req.dryRun) {
    const graph = patchWorkflow(r.workflow, r.manifest, { image: `dry-run/${master.file}`, prompt, seed, filenamePrefix });
    return { dryRun: true as const, actorId: actor.id, angle: req.angle, master: master.file, mirrored: Boolean(mirror), prompt, seed, recipe: { id: r.manifest.id, fingerprint: r.manifest.fingerprint }, graph };
  }
  await assertModelFiles(r.manifest.requiredModels);
  const releaseGpuJob = holdGpu(`angle ${actor.id}/${req.angle}`);
  try {
  await assertQueueIdle();
  const input = mirror ? await flipImage(master.bytes) : master.bytes;
  const up = await uploadUnique(input, uniqueUploadName(tag, "image", path.extname(master.file)), "studio/actors", "image/png");
  const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { image: up.ref, prompt, seed, filenamePrefix }), { label: `angle ${actor.id} ${req.angle}`, outputNode: r.manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-angle-${tag}`, record: { kind: "actor-angle", label: `Actor angle: ${actor.displayName} · ${req.angle}`, subject: { type: "actor", id: actor.id, detail: req.angle }, manifest: r.manifest } });
  const bytes = mirror ? await flipImage(run.bytes) : run.bytes;
  const updated = await addAngleVersion(actor.id, req.angle, { bytes, ext: ".png" }, { recipeId: r.manifest.id, recipeFingerprint: r.manifest.fingerprint, seed, promptId: run.promptId, prompt: mirror ? `${MIRROR_NOTE}${prompt}` : prompt });
  return { dryRun: false as const, actor: updated, angle: req.angle };
  } finally { releaseGpuJob(); }
}

