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

/** Preference order by shot framing, read from the shot's image prompt and beat. */
export function anglePreference(text: string): Angle[] {
  const t = text.toLowerCase();
  if (/full[- ]?body|head to toe|wide shot|walking|walks|standing|stands|whole body/.test(t)) return ["fullBody", "fullBodyRight", "fullBodyLeft", "threeQuarterLeft", "threeQuarterRight", "front"];
  if (/profile|side view|from the side|looks away|turns/.test(t)) return ["profile", "threeQuarterLeft", "threeQuarterRight", "front", "fullBody"];
  if (/from behind|back view|over the shoulder/.test(t)) return ["back", "threeQuarterLeft", "profile", "fullBody"];
  return ["threeQuarterLeft", "threeQuarterRight", "front", "profile", "fullBody"];
}

export type ReferenceAngle = { angle: Angle; version: number; file: string };

export async function approvedReferenceAngles(actor: Actor, shotText: string, max = MAX_EXTRA_REFERENCES): Promise<ReferenceAngle[]> {
  const out: ReferenceAngle[] = [];
  for (const angle of anglePreference(shotText)) {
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
