/**
 * Which of an actor's APPROVED reference angles to feed into a keyframe as extra
 * identity references (Qwen-Image-Edit-2511 takes up to 3 images: the master plus
 * two of these). Only angles that are approved, made from the current master and
 * whose file still matches the approval count; nothing is used otherwise.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { angleStatus, currentVersion } from "./angles";
import type { Actor, Angle } from "./schema";
import { actorDir } from "./store";

export const MULTIREF_RECIPE = "qwen-image-edit-2511-multiref";
export const MAX_EXTRA_REFERENCES = 2;

/** The shot's explicit camera fields: the only input that chooses reference angles (never the prompt, beat or pose prose). */
export type CameraFields = { size: string; angle: string };

/** Best-matching angle order for the camera size and angle. */
function framingOrder(camera: CameraFields): Angle[] {
  const size = camera.size.toLowerCase();
  const angle = camera.angle.toLowerCase();
  const fullBody = /full[- ]?(body|shot|length)|head to toe|whole body|long shot|\bwide\b/.test(size) && !/\b(close|medium)\b/.test(size);
  const left = /\bleft\b/.test(angle);
  const right = /\bright\b/.test(angle);
  if (fullBody) return left ? ["fullBodyLeft", "fullBody", "fullBodyRight", "threeQuarterLeft", "threeQuarterRight", "front"] : right ? ["fullBodyRight", "fullBody", "fullBodyLeft", "threeQuarterRight", "threeQuarterLeft", "front"] : ["fullBody", "fullBodyRight", "fullBodyLeft", "threeQuarterLeft", "threeQuarterRight", "front"];
  // Three-quarter before "side", so "beside" (which contains the letters side) and "three-quarter beside" stay a three-quarter, not a profile.
  if (/three[- ]quarter|3\/4|\b45\b/.test(angle) && right && !left) return ["threeQuarterRight", "threeQuarterLeft", "front", "profile", "fullBody"];
  if (/three[- ]quarter|3\/4|\b45\b/.test(angle)) return ["threeQuarterLeft", "threeQuarterRight", "front", "profile", "fullBody"];
  if (/\bprofile\b|\bside\b/.test(angle)) return ["profile", "threeQuarterLeft", "threeQuarterRight", "front", "fullBody"];
  if (/behind|back view|from the back|over the shoulder/.test(angle)) return ["back", "threeQuarterLeft", "profile", "fullBody"];
  if (/front|straight on|to camera|into (the )?(lens|camera)/.test(angle)) return ["front", "threeQuarterLeft", "threeQuarterRight", "profile", "fullBody"];
  return ["threeQuarterLeft", "threeQuarterRight", "front", "profile", "fullBody"];
}

/**
 * Preference order for the two extra references: the best-matching angle
 * first, then the front face (the master stays image 1), then the rest.
 */
export function anglePreference(camera: CameraFields): Angle[] {
  const [best, ...rest] = framingOrder(camera);
  return [...new Set<Angle>([best!, ...(best === "front" ? [] : (["front"] as Angle[])), ...rest])];
}

export type ReferenceAngle = { angle: Angle; version: number; file: string };

export async function approvedReferenceAngles(actor: Actor, camera: CameraFields, max = MAX_EXTRA_REFERENCES): Promise<ReferenceAngle[]> {
  const out: ReferenceAngle[] = [];
  for (const angle of anglePreference(camera)) {
    if (out.length >= max) break;
    const st = await angleStatus(actor, angle);
    const cur = currentVersion(actor.angles[angle]);
    if (st.state === "approved" && cur) out.push({ angle, version: cur.version, file: cur.file });
  }
  return out;
}

export async function readAngleBytes(actor: Actor, ref: ReferenceAngle): Promise<Buffer> {
  return readFile(path.join(actorDir(actor.id), ref.file));
}
