/**
 * Resolve asset refs to files and their live gate checks, reusing each
 * record's own approval rules (scenes, UGC clips, voice takes). Project files
 * are gated by the shot approval, pinned to the file hash.
 */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { approvalCheck, effectiveApproval, type GateCheck } from "@/lib/quality/approval";
import { loadSceneContext, sceneChecks } from "@/lib/scenes/approval";
import { readScene, sceneFile } from "@/lib/scenes/store";
import { CLIP_VIDEO_PIN, clipApprovalCheck, currentClipPins } from "@/lib/ugc/gate";
import { readUgcClip, ugcDir } from "@/lib/ugc/store";
import { dialogueChecks, findTake, takeSha } from "@/lib/voices/approval";
import { readVoice, voiceDir } from "@/lib/voices/store";
import type { AssetRef, Project, Shot } from "./schema";
import { selectedTake } from "./shots";
import { projectFile } from "./store";

export type ResolvedRef = { path: string; sha256: string; checks: GateCheck[]; isImage: boolean };

export const SHOT_TAKE_PIN = "shot.take";
/** Pin of a project-file start image approval (Shot.imageApproval). */
export const IMAGE_PIN = "shot.image";
const IMAGE_RE = /\.(png|jpe?g)$/i;

export async function resolveRef(projectId: string, ref: AssetRef): Promise<ResolvedRef> {
  if (ref.kind === "scene") {
    if (!ref.id) throw new StudioError("validation", "Scene ref without id.");
    const ctx = await loadSceneContext(await readScene(ref.id));
    const checks = sceneChecks(ctx);
    if (ref.version && ref.version !== ctx.scene.version) checks.push({ label: `scene ${ref.id}`, ok: false, reason: `ref pins v${ref.version}, scene is now v${ctx.scene.version}` });
    return { path: sceneFile(ref.id, ctx.scene.image.file), sha256: ctx.imageSha, checks, isImage: true };
  }
  if (ref.kind === "ugc") {
    if (!ref.id) throw new StudioError("validation", "Clip ref without id.");
    const clip = await readUgcClip(ref.id);
    const pins = await currentClipPins(clip);
    return { path: path.join(ugcDir(clip.id), clip.videoFile), sha256: pins[CLIP_VIDEO_PIN]!, checks: [clipApprovalCheck(clip, pins)], isImage: false };
  }
  if (ref.kind === "voiceTake") {
    if (!ref.id || !ref.file) throw new StudioError("validation", "Voice take ref needs id and file.");
    const voice = await readVoice(ref.id);
    const take = findTake(voice, ref.file);
    const sha = await takeSha(voice, take);
    return { path: path.join(voiceDir(voice.id), take.file), sha256: sha, checks: dialogueChecks(voice, take, sha), isImage: false };
  }
  if (!ref.file) throw new StudioError("validation", "File ref without file.");
  const full = projectFile(projectId, ref.file);
  const sha = await sha256FileOrMissing(full);
  const checks: GateCheck[] = [];
  if (sha === "missing") checks.push({ label: ref.file, ok: false, reason: "file missing" });
  else if (ref.sha256 && ref.sha256 !== sha) checks.push({ label: ref.file, ok: false, reason: "file changed since it was attached" });
  return { path: full, sha256: sha, checks, isImage: IMAGE_RE.test(ref.file) };
}

/** What the edit uses for a shot: the selected take for clips, else the start image. */
export function shotMediaRef(shot: Shot): AssetRef | null {
  if (shot.technique === "talking" || shot.technique === "broll-i2v") return selectedTake(shot);
  // Animated graphic cards come in as a video take; the start image is their poster frame.
  if (shot.technique === "graphic" && selectedTake(shot)) return selectedTake(shot);
  return shot.startImage;
}

/** Resolve a shot's edit media with its gate checks (library approvals, or the shot approval for project files). */
export async function resolveShotMedia(p: Project, shot: Shot): Promise<ResolvedRef> {
  const ref = shotMediaRef(shot);
  if (!ref) throw new StudioError("validation", `Shot ${shot.id} has no ${shot.technique === "talking" || shot.technique === "broll-i2v" ? "selected take" : "start image"}.`);
  const r = await resolveRef(p.id, ref);
  if (ref.kind === "file") {
    const take = selectedTake(shot);
    if (take?.experimental) r.checks.push({ label: `shot ${shot.id}`, ok: false, reason: "experimental take" });
    r.checks.push(approvalCheck(`shot ${shot.id}`, shot.approval, { [SHOT_TAKE_PIN]: r.sha256 }));
  }
  return r;
}

/**
 * Is the image the shot uses now approved? Scene images follow the scene's own
 * approval gates; project-file images follow Shot.imageApproval pinned to the
 * file hash (a still or graphic whose edit media IS that file also counts its
 * shot approval, so approvals made before imageApproval existed still hold).
 */
export async function startImageApproved(p: Project, s: Shot): Promise<boolean> {
  const ref = s.startImage;
  if (!ref) return false;
  try {
    const r = await resolveRef(p.id, ref);
    if (ref.kind !== "file") return r.checks.length > 0 && r.checks.every((c) => c.ok);
    if (r.checks.some((c) => !c.ok)) return false;
    if (effectiveApproval(s.imageApproval, { [IMAGE_PIN]: r.sha256 }).status === "approved") return true;
    const media = shotMediaRef(s);
    return Boolean(media && media.kind === "file" && media.file === ref.file && effectiveApproval(s.approval, { [SHOT_TAKE_PIN]: r.sha256 }).status === "approved");
  } catch {
    return false;
  }
}
