/**
 * Attach existing library assets to a shot: actor and voice, a start image,
 * an imported dialogue take, or an existing clip as a take. The ref must
 * resolve now (the record exists, the file is there); approval is checked
 * live by the gates, not here.
 */
import { StudioError } from "@/lib/comfy/errors";
import { readActor } from "@/lib/actors/store";
import { readVoice } from "@/lib/voices/store";
import { resolveRef } from "./refs";
import { AssetRefSchema, type AssetRef, type Take } from "./schema";
import { findShot, nextTakeId, replaceShot, withSelectedTake } from "./shots";
import { refuseCoveredCut } from "@/lib/platforms/youtube-shorts/production-manager/guard";
import { readProject, writeProject } from "./store";

export type AttachRequest =
  | { field: "character"; id: string | null }
  | { field: "voice"; id: string | null }
  | { field: "startImage" | "audio" | "take"; ref: Partial<AssetRef> & { kind: AssetRef["kind"] } };

export async function attachToShot(projectId: string, shotId: string, req: AttachRequest) {
  const p = await readProject(projectId);
  const shot = findShot(p, shotId);
  const at = new Date().toISOString();
  if (req.field === "character" || req.field === "voice") {
    if (req.id) await (req.field === "character" ? readActor(req.id) : readVoice(req.id));
    const refs = { ...shot.refs, [req.field === "character" ? "characterId" : "voiceId"]: req.id };
    return writeProject(replaceShot(p, { ...shot, refs }, at, `${req.field}_set ${shotId} ${req.id ?? "none"}`));
  }
  if (req.field === "startImage") await refuseCoveredCut(projectId, shotId);
  const ref = AssetRefSchema.parse(req.ref);
  const resolved = await resolveRef(p.id, ref);
  if (resolved.sha256 === "missing") throw new StudioError("validation", `${ref.file ?? ref.id} is missing.`);
  const pinned: AssetRef = { ...ref, sha256: ref.kind === "file" ? resolved.sha256 : ref.sha256 };
  if (req.field === "startImage") {
    if (!resolved.isImage) throw new StudioError("validation", "Start image must be a PNG or JPEG.");
    return writeProject(replaceShot(p, { ...shot, startImage: pinned }, at, `start_image_set ${shotId}`));
  }
  if (req.field === "audio") {
    if (ref.kind !== "voiceTake" && ref.kind !== "file") throw new StudioError("validation", "Shot audio is a voice take or a project WAV.");
    return writeProject(replaceShot(p, { ...shot, audio: pinned }, at, `audio_set ${shotId}`));
  }
  if (ref.kind !== "ugc" && ref.kind !== "file") throw new StudioError("validation", "A take is a clip record or a project video file.");
  if (resolved.isImage) throw new StudioError("validation", "A take must be a video.");
  const take: Take = { ...pinned, takeId: nextTakeId(shot, "take"), recipeId: null, recipeFingerprint: null, promptId: null, seed: null, experimental: false, source: null, sourceHash: null, at };
  const withTake = replaceShot(p, { ...shot, takes: [...shot.takes, take] }, at, `take_attached ${shotId} ${take.takeId}`);
  return writeProject(withSelectedTake(withTake, shotId, take.takeId, at));
}
