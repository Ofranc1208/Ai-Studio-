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
import { sha256, sha256FileOrMissing } from "@/lib/media/hash";
import { decide, effectiveApproval, pendingApproval, type DecisionInput } from "@/lib/quality/approval";
import { writeBufferExclusive } from "@/lib/storage/atomic";
import { ANGLES, type Actor, type Angle, type AngleRecord, type AngleVersion } from "./schema";
import { actorDir, readActor, writeActor } from "./store";

export const ANGLE_PIN = "actor.angle";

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

export async function masterOf(actor: Actor): Promise<{ file: string; bytes: Buffer; sha: string }> {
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
