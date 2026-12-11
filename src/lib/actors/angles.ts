/**
 * Actor reference set (turnaround sheet): the master plus front, 3/4 left,
 * 3/4 right, profile, back and full body. Every angle is made from the master
 * portrait only (Qwen-Image-Edit-2511 reference recipe, never chained from
 * another generated angle), is versioned (older versions kept), and is
 * approved per angle with a pin on its file hash.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { runWorkflow, uniqueUploadName, uploadUnique } from "@/lib/comfy/jobs";
import { sha256, sha256FileOrMissing } from "@/lib/media/hash";
import { flipImage } from "@/lib/media/normalize";
import { decide, effectiveApproval, pendingApproval, type DecisionInput } from "@/lib/quality/approval";
import { loadRecipe } from "@/lib/recipes/load";
import { holdGpu } from "@/lib/projects/gpu-lock";
import { assertLicensed, assertModelFiles, assertQueueIdle, assertRecipeActive } from "@/lib/recipes/preflight";
import { patchWorkflow } from "@/lib/recipes/validate";
import { writeBufferExclusive } from "@/lib/storage/atomic";
import { ANGLES, type Actor, type Angle, type AngleRecord, type AngleVersion } from "./schema";
import { actorDir, readActor, writeActor } from "./store";

export const ANGLE_RECIPE = "qwen-image-edit-2511-reference";
export const ANGLE_PIN = "actor.angle";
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

export const emptyAngle = (): AngleRecord => ({ versions: [], current: null, approval: pendingApproval() });

export function currentVersion(a: AngleRecord | undefined): AngleVersion | null {
  return a?.versions.find((v) => v.version === a.current) ?? null;
}

/** Status of one angle for display: missing, stale (master changed), or its approval state. */
export async function angleStatus(actor: Actor, angle: Angle): Promise<{ state: "missing" | "pending" | "approved" | "rejected" | "stale"; version: number | null; reason?: string }> {
  const rec = actor.angles[angle];
  const cur = currentVersion(rec);
  if (!rec || !cur) return { state: "missing", version: null };
  const masterFile = actor.references.masterPortrait;
  const masterSha = masterFile ? await sha256FileOrMissing(path.join(actorDir(actor.id), masterFile)) : "missing";
  if (cur.masterSha256 !== masterSha) return { state: "stale", version: cur.version, reason: "the master portrait changed since this was made" };
  const fileSha = await sha256FileOrMissing(path.join(actorDir(actor.id), cur.file));
  const eff = effectiveApproval(rec.approval, { [ANGLE_PIN]: fileSha });
  if (eff.status === "approved") return { state: "approved", version: cur.version };
  if (eff.status === "rejected") return { state: "rejected", version: cur.version };
  return { state: "pending", version: cur.version, reason: eff.reason };
}

async function masterOf(actor: Actor): Promise<{ file: string; bytes: Buffer; sha: string }> {
  const file = actor.references.masterPortrait;
  if (!file) throw new StudioError("validation", `Actor ${actor.id} has no master portrait yet.`);
  const bytes = await readFile(path.join(actorDir(actor.id), file)).catch(() => null);
  if (!bytes) throw new StudioError("validation", `Actor ${actor.id}'s master portrait file is missing.`);
  return { file, bytes, sha: sha256(bytes) };
}

/** Add a finished image as the next version of an angle (generated or uploaded); resets that angle's approval. */
export async function addAngleVersion(actorId: string, angle: Angle, image: { bytes: Buffer; ext: ".png" | ".jpg" }, meta: Partial<AngleVersion>, at = new Date().toISOString()): Promise<Actor> {
  const actor = await readActor(actorId);
  const master = await masterOf(actor);
  const rec = actor.angles[angle] ?? emptyAngle();
  const version = (rec.versions.at(-1)?.version ?? 0) + 1;
  const file = `angle_${angle}_v${version}${image.ext}`;
  await writeBufferExclusive(path.join(actorDir(actor.id), file), image.bytes);
  const v: AngleVersion = { version, file, sha256: sha256(image.bytes), masterSha256: master.sha, outfitSha256: null, recipeId: null, recipeFingerprint: null, seed: null, promptId: null, prompt: "", at, ...meta };
  const retired = rec.versions.map((x) => (x.superseded ? x : { ...x, superseded: { at, reason: `replaced by v${version}` } }));
  const next: AngleRecord = { versions: [...retired, v], current: version, approval: pendingApproval() };
  return writeActor({ ...actor, angles: { ...actor.angles, [angle]: next }, updatedAt: at, productionHistory: [...actor.productionHistory, { at, event: "angle_added", detail: `${angle} v${version}${v.recipeId ? ` (${v.recipeId})` : " (upload)"}` }] });
}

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

/** Choose which stored version of an angle is current (older versions are never deleted); resets its approval. */
export async function setAngleVersion(actorId: string, angle: Angle, version: number, at = new Date().toISOString()): Promise<Actor> {
  const actor = await readActor(actorId);
  const rec = actor.angles[angle];
  if (!rec?.versions.some((v) => v.version === version)) throw new StudioError("validation", `${angle} has no version ${version}.`);
  if (rec.current === version) return actor;
  return writeActor({ ...actor, angles: { ...actor.angles, [angle]: { ...rec, current: version, approval: pendingApproval() } }, updatedAt: at, productionHistory: [...actor.productionHistory, { at, event: "angle_version_used", detail: `${angle} v${version}` }] });
}

/** Owner decision on the current version of one angle. */
export async function reviewAngle(actorId: string, angle: Angle, input: DecisionInput, at = new Date().toISOString()): Promise<Actor> {
  const actor = await readActor(actorId);
  const rec = actor.angles[angle];
  const cur = currentVersion(rec);
  if (!rec || !cur) throw new StudioError("validation", `${angle} has no image yet.`);
  const st = await angleStatus(actor, angle);
  if (input.decision === "approve" && st.state === "stale") throw new StudioError("validation", `Cannot approve ${angle}: ${st.reason}. Regenerate it from the current master first.`);
  const fileSha = await sha256FileOrMissing(path.join(actorDir(actor.id), cur.file));
  if (fileSha === "missing") throw new StudioError("validation", `${cur.file} is missing.`);
  const approval = decide({ ...input, pins: { [ANGLE_PIN]: fileSha }, at });
  return writeActor({ ...actor, angles: { ...actor.angles, [angle]: { ...rec, approval } }, updatedAt: at, productionHistory: [...actor.productionHistory, { at, event: `angle_${input.decision}d`, detail: `${angle} v${cur.version} by ${input.by} (${input.authority ?? "owner"})` }] });
}

/** Angles with no image yet (what "Generate reference set" would make). */
export const missingAngles = (actor: Actor): Angle[] => ANGLES.filter((a) => !currentVersion(actor.angles[a]));
