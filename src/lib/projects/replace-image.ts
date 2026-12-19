/**
 * Replace image: put the owner's own picture (upload, or one picked from the
 * asset library) into a shot as a NEW version. Nothing is overwritten:
 *  - a shot whose image is a scene gets the next scene version (the scene
 *    service resets its approval) and a candidate pointing at it;
 *  - a shot whose image is a project file gets a new file under stills/uploads/
 *    and a candidate for it (the previous image is kept as a candidate too).
 * The picture is normalized to the shot's target size. Clips made from the old
 * image become stale by themselves (their sourceHash no longer matches).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { actorDir, listActors } from "@/lib/actors/store";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 } from "@/lib/media/hash";
import { normalizeImage, type Normalized } from "@/lib/media/normalize";
import { createScene, replaceSceneImage } from "@/lib/scenes/register";
import { listScenes, readScene, sceneExists, sceneFile } from "@/lib/scenes/store";
import { writeBufferExclusive } from "@/lib/storage/atomic";
import { shotFreshness } from "./freshness";
import { resolveRef } from "./refs";
import type { AssetRef, Project, Shot, Take } from "./schema";
import { findShot, nextTakeId, replaceShot } from "./shots";
import { refuseCoveredCut } from "@/lib/platforms/youtube-shorts/production-manager/guard";
import { projectFile, readProject, writeProject } from "./store";

const up32 = (n: number) => Math.ceil(n / 32) * 32;

/** The size a shot's image must be: the recipe's width/height when it sets them, else the project frame rounded up to multiples of 32 (1080x1920 -> 1088x1920, what the video model wants). */
export function targetSize(p: Project, s: Shot): { width: number; height: number } {
  const w = Number(s.recipe?.inputs.width);
  const h = Number(s.recipe?.inputs.height);
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) return { width: w, height: h };
  return { width: up32(p.format.width), height: up32(p.format.height) };
}

export type ImageSource = { kind: "upload"; bytes: Buffer; name: string } | { kind: "library"; library: "scene" | "actor"; id: string };

export type LibraryImage = { library: "scene" | "actor"; id: string; label: string; detail: string; src: string };

/** Pictures the owner can reuse: scene stills and actor master portraits. */
export async function listLibraryImages(): Promise<LibraryImage[]> {
  const [scenes, actors] = await Promise.all([listScenes(), listActors()]);
  return [
    ...actors.filter((a) => a.references.masterPortrait).map((a) => ({ library: "actor" as const, id: a.id, label: a.displayName, detail: "actor master", src: `/api/actors/${a.id}/media/${a.references.masterPortrait}` })),
    ...scenes.map((s) => ({ library: "scene" as const, id: s.id, label: s.displayName, detail: `scene v${s.version}`, src: `/api/scenes/${s.id}/media/${s.image.file}` })),
  ];
}

async function readLibraryBytes(src: Extract<ImageSource, { kind: "library" }>): Promise<{ bytes: Buffer; label: string }> {
  if (src.library === "scene") {
    const s = await readScene(src.id).catch(() => null);
    if (!s) throw new StudioError("validation", `Scene ${src.id} not found.`);
    return { bytes: await readFile(sceneFile(s.id, s.image.file)), label: `scene ${s.id} v${s.version}` };
  }
  const a = (await listActors()).find((x) => x.id === src.id);
  if (!a?.references.masterPortrait) throw new StudioError("validation", `Actor ${src.id} has no master portrait.`);
  return { bytes: await readFile(path.join(actorDir(a.id), a.references.masterPortrait)), label: `actor ${a.id} master` };
}

/** The version list entry for what the shot shows now, when it is not listed yet (so Replace never hides the previous picture). */
async function currentAsCandidate(shot: Shot, at: string): Promise<Omit<Take, "takeId"> | null> {
  const cur = shot.startImage;
  const base = { id: null, file: null, sha256: null, version: null, note: "", recipeId: null, recipeFingerprint: null, promptId: null, seed: null, experimental: false, source: null, sourceHash: null, at };
  if (!cur) return null;
  if (cur.kind === "file") return shot.candidates.some((c) => c.kind === "file" && c.file === cur.file) ? null : { ...base, kind: "file", file: cur.file, sha256: cur.sha256, note: cur.note || "original image" };
  if (cur.kind !== "scene" || !cur.id) return null;
  const sc = await readScene(cur.id).catch(() => null);
  if (!sc || shot.candidates.some((c) => c.kind === "scene" && c.id === sc.id && c.sha256 === sc.image.sha256)) return null;
  return { ...base, kind: "scene", id: sc.id, file: sc.image.file, sha256: sc.image.sha256, version: sc.version, note: sc.generation.prompt, recipeId: sc.generation.recipeId, recipeFingerprint: sc.generation.recipeFingerprint, seed: sc.generation.seed };
}

export type ReplaceResult = { project: Project; candidate: Take; target: { width: number; height: number }; from: { width: number; height: number }; cropped: number; upscaled: boolean; staleClips: string[]; note: string };

export async function replaceShotImage(projectId: string, shotId: string, src: ImageSource, at = new Date().toISOString()): Promise<ReplaceResult> {
  await refuseCoveredCut(projectId, shotId);
  const p0 = await readProject(projectId);
  const shot0 = findShot(p0, shotId);
  const target = targetSize(p0, shot0);
  const raw = src.kind === "upload" ? { bytes: src.bytes, label: `uploaded ${path.basename(src.name)}` } : await readLibraryBytes(src);
  const norm: Normalized = await normalizeImage(raw.bytes, target);
  const source: Take["source"] = src.kind === "upload" ? "upload" : "library";
  const note = raw.label;

  const useScene = shot0.startImage?.kind === "scene" || (!shot0.startImage && Boolean(shot0.recipe));
  const previous = await currentAsCandidate(shot0, at);
  let ref: AssetRef;
  let cand: Omit<Take, "takeId">;
  if (useScene) {
    const sceneId = shot0.startImage?.kind === "scene" && shot0.startImage.id ? shot0.startImage.id : `${p0.id}-${shot0.id}`;
    const generation = { modelId: "owner-image", recipeId: null, recipeVersion: null, recipeFingerprint: null, workflowFile: null, prompt: note, negative: "", seed: null, settings: { source, originalName: src.kind === "upload" ? path.basename(src.name) : raw.label }, identityMethod: "owner supplied" };
    const upload = { bytes: norm.png, name: `${sceneId}.png` };
    const scene = (await sceneExists(sceneId))
      ? await replaceSceneImage(sceneId, upload, generation, { experimental: false }, at)
      : await createScene({ id: sceneId, kind: shot0.refs.characterId ? "talking" : "broll", displayName: `${p0.displayName} · ${shot0.id}`, description: shot0.beat, actorId: shot0.refs.characterId, projectId: p0.id, generation, dialogue: null, experimental: false }, upload, at);
    ref = { kind: "scene", id: scene.id, file: null, sha256: null, version: null, note: "" };
    cand = { kind: "scene", id: scene.id, file: scene.image.file, sha256: scene.image.sha256, version: scene.version, note, recipeId: null, recipeFingerprint: null, promptId: null, seed: null, experimental: false, source, sourceHash: null, at };
  } else {
    const stamp = at.replace(/[^0-9]/g, "").slice(0, 14);
    const file = `stills/uploads/${shot0.id}-${stamp}-${sha256(norm.png).slice(0, 6)}.png`;
    await writeBufferExclusive(projectFile(p0.id, file), norm.png);
    ref = { kind: "file", id: null, file, sha256: sha256(norm.png), version: null, note };
    cand = { kind: "file", id: null, file, sha256: ref.sha256, version: null, note, recipeId: null, recipeFingerprint: null, promptId: null, seed: null, experimental: false, source, sourceHash: null, at };
  }
  // Re-read: the scene write took a moment and other shots may have changed.
  const latest = await readProject(p0.id);
  const cur = findShot(latest, shotId);
  const added = [...(previous ? [previous] : []), cand].map((c, i) => ({ ...c, takeId: `cand-${cur.candidates.length + i + 1}` }));
  const live = { ...cur, candidates: [...cur.candidates, ...added] };
  const mediaIsImage = !(cur.technique === "talking" || cur.technique === "broll-i2v" || (cur.technique === "graphic" && cur.takes.length));
  const next: Shot = { ...live, startImage: ref, imageApproval: { status: "pending_review", by: null, at: null }, approval: mediaIsImage ? { status: "pending_review", by: null, at: null } : cur.approval };
  const project = await writeProject(replaceShot(latest, next, at, `image_replaced ${shotId} source=${source} ${note}`));
  const fresh = await shotFreshness(project, findShot(project, shotId));
  const staleClips = findShot(project, shotId).takes.filter((t) => fresh.takes[t.takeId] === "stale").map((t) => t.takeId);
  // Make sure the new image resolves (catches a scene that could not be read back).
  await resolveRef(project.id, ref);
  return { project, candidate: added.at(-1)!, target, from: norm.from, cropped: norm.cropped, upscaled: norm.upscaled, staleClips, note };
}
