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

/** Best-matching angle order by framing (camera angle, pose, prompt and beat text). */
function framingOrder(t: string): Angle[] {
  // "standing" in a medium or close shot is not a full-body framing
  const fullBody = /full[- ]?body|head to toe|whole body/.test(t) || (!/\b(close[- ]?up|close detail|medium)\b/.test(t) && /wide shot|walking|walks|standing|stands/.test(t));
  if (fullBody) return /\bleft\b/.test(t) ? ["fullBodyLeft", "fullBody", "fullBodyRight", "threeQuarterLeft", "threeQuarterRight", "front"] : /\bright\b/.test(t) ? ["fullBodyRight", "fullBody", "fullBodyLeft", "threeQuarterRight", "threeQuarterLeft", "front"] : ["fullBody", "fullBodyRight", "fullBodyLeft", "threeQuarterLeft", "threeQuarterRight", "front"];
  if (/profile|side view|from the side|looks away|turns/.test(t)) return ["profile", "threeQuarterLeft", "threeQuarterRight", "front", "fullBody"];
  if (/from behind|back view|over the shoulder/.test(t)) return ["back", "threeQuarterLeft", "profile", "fullBody"];
  if (/(three[- ]quarter|3\/4|45\s*°?)\s*right|right\s*(45|three[- ]quarter)/.test(t)) return ["threeQuarterRight", "threeQuarterLeft", "front", "profile", "fullBody"];
  if (/front|straight on|to camera|into (the )?(lens|camera)/.test(t)) return ["front", "threeQuarterLeft", "threeQuarterRight", "profile", "fullBody"];
  return ["threeQuarterLeft", "threeQuarterRight", "front", "profile", "fullBody"];
}

/**
 * Preference order for the two extra references: the best-matching angle
 * first, then the front face (the master stays image 1), then the rest.
 */
export function anglePreference(text: string): Angle[] {
  const order = framingOrder(text.toLowerCase());
  const [best, ...rest] = order;
  return [...new Set<Angle>([best!, ...(best === "front" ? [] : (["front"] as Angle[])), ...rest])];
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
