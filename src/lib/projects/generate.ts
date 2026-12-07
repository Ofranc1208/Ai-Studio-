/**
 * Shot generation through recipes (the Production Engine's project entry
 * point). Sequences existing services only:
 *  - keyframe: any image recipe (face-locked inpaint, plain text-to-image) ->
 *    registered as a versioned scene record (scenes keep their own approval);
 *  - clip, talking: the existing talking-clip orchestrator (UGC record);
 *  - clip, broll-i2v: the LTX two-stage graph with a silent track (as the
 *    promo's I2V B-roll was made), saved as a project take.
 * Every step can dry-run: the gate result and the exact graph, with no
 * uploads and no ComfyUI calls. One GPU job at a time (assertQueueIdle).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { MULTIREF_RECIPE, approvedReferenceAngles, readAngleBytes, type ReferenceAngle } from "@/lib/actors/reference-angles";
import type { Actor } from "@/lib/actors/schema";
import { actorDir, readActor } from "@/lib/actors/store";
import { StudioError } from "@/lib/comfy/errors";
import { runWorkflow, uniqueUploadName, uploadUnique } from "@/lib/comfy/jobs";
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";
import { sha256 } from "@/lib/media/hash";
import { silentWav } from "@/lib/media/wav";
import { decide, enforceGate } from "@/lib/quality/approval";
import { checkMouth, mouthNote, type MouthCheck } from "@/lib/quality/mouth";
import { loadRecipe } from "@/lib/recipes/load";
import { assertLicensed, assertModelFiles, assertQueueIdle, assertRecipeActive } from "@/lib/recipes/preflight";
import { patchWorkflow } from "@/lib/recipes/validate";
import { createScene, replaceSceneImage } from "@/lib/scenes/register";
import { sceneExists, sceneFile } from "@/lib/scenes/store";
import { writeBufferExclusive, writeJsonAtomic } from "@/lib/storage/atomic";
import { generateTalkingClip } from "@/lib/ugc/generate";
import { ugcDir } from "@/lib/ugc/store";
import { CLIP_VIDEO_PIN } from "@/lib/ugc/gate";
import { dryRunTalkingClip } from "@/lib/ugc/plan";
import type { CreateUgcClip } from "@/lib/ugc/schema";
import { clipSource, keyframeSource } from "./baseline";
import { enginePrompts, loadProductionContext, type EnginePrompts } from "./context";
import { assertLocks, keyframeRoute, lockedActorId, propSheet, shotLocks } from "./continuity";
import { actorFacts } from "./continuity-store";
import { defaultIdentityJudge, type IdentityJudge } from "./identity-check";
import { IMAGE_PIN } from "./refs";
import { remakeAllowed } from "./still-check";
import { planBroll, resolveBrollRecipe } from "./motion";
import { resolveRef } from "./refs";
import type { Project, Shot, Take } from "./schema";
import { findShot, nextTakeId, replaceShot } from "./shots";
import { projectFile, readProject, writeProject } from "./store";

export type GenerateRequest = { step: "keyframe" | "clip"; dryRun?: boolean; experimental?: boolean; seed?: number; benchmarkId?: string; /** B-roll motion recipe override (see motion.ts). */ recipeId?: string; /** Keyframes: skip the one automatic remake after a failed identity check. */ noRemake?: boolean };

const TIMEOUT_MS = 20 * 60_000;
const UPLOAD_SUBFOLDER = "studio/projects";
/** Recipe inputs given as { "$file": "<project-relative path>" } are uploaded and replaced by the ComfyUI ref. */
type FileInput = { $file: string };
const isFileInput = (v: unknown): v is FileInput => typeof v === "object" && v !== null && typeof (v as FileInput).$file === "string";

const aspectOf = (p: Project): "9:16" | "16:9" => (p.format.height >= p.format.width ? "9:16" : "16:9");
const randomSeed = () => Math.floor(Math.random() * 2 ** 32);
const mimeOf = (file: string) => (/\.png$/i.test(file) ? "image/png" : /\.jpe?g$/i.test(file) ? "image/jpeg" : /\.wav$/i.test(file) ? "audio/wav" : "application/octet-stream");

function loadActiveRecipe(id: string): { manifest: RecipeManifest; workflow: ComfyApiWorkflow } {
  const r = loadRecipe(id);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  return r;
}

export async function generateShot(projectId: string, shotId: string, req: GenerateRequest) {
  const p = await readProject(projectId);
  const shot = findShot(p, shotId);
  // Brand look, cast identity and the chosen set go into the engine prompt automatically (context.ts); the shot's own text is stored unchanged.
  const prompts = enginePrompts(await loadProductionContext(p), shot);
  if (req.step === "keyframe") return generateLockedKeyframe(p, shot, req, prompts);
  if (shot.technique === "talking") return generateTalking(p, shot, req, prompts);
  if (shot.technique === "broll-i2v") return generateBroll(p, shot, req, prompts);
  throw new StudioError("validation", `Shot ${shot.id} (${shot.technique}) has no clip step; the editor animates it.`);
}

// ---------------------------------------------------------------- keyframe

export type LockedKeyframeDeps = { identityJudge?: IdentityJudge | null };

/**
 * Continuity-locked keyframe: validate the shot's locks (missing ones block),
 * route a shot with the actor lock through Qwen-Image-Edit-2511 with the
 * actor's portrait as image 1, render, then check the person against the
 * portrait. A drifted still is rejected and remade once (hard cap: the first
 * image plus one remake over all versions, as the still check); old versions
 * are kept.
 */
export async function generateLockedKeyframe(p: Project, shot: Shot, req: GenerateRequest, prompts: EnginePrompts, deps: LockedKeyframeDeps = {}) {
  const actorId = lockedActorId(p, shot);
  assertLocks(p, shot, await actorFacts([actorId]));
  const route = keyframeRoute(p, shot);
  let routed: Shot = { ...shot, recipe: { id: route.recipeId, inputs: route.inputs }, refs: { ...shot.refs, characterId: route.portraitActorId ?? (route.identityActorId ? null : shot.refs.characterId) } };
  let base = p;
  if (route.rerouted && !req.dryRun) {
    // the person rule moved this shot off text-to-image: save that on the shot so the card, the stale check and the next run agree
    const at = new Date().toISOString();
    base = await writeProject(replaceShot(p, routed, at, `recipe_routed ${shot.id} ${shot.recipe?.id ?? "none"} -> ${route.recipeId} (actor lock ${route.portraitActorId})`));
    routed = findShot(base, shot.id);
  }
  const first = await generateKeyframe(base, routed, req, prompts);
  if (first.dryRun) return { ...first, route };
  const judge = deps.identityJudge === undefined ? defaultIdentityJudge() : deps.identityJudge;
  if (!route.identityActorId || !judge) return { ...first, route, identity: null };
  type Made = Extract<Awaited<ReturnType<typeof generateKeyframe>>, { dryRun: false }>;
  const check = async (r: Made) => {
    const a = await readActor(route.identityActorId!);
    const portrait = path.join(actorDir(a.id), a.references.masterPortrait ?? "");
    const verdict = await judge(portrait, sceneFile(r.scene.id, r.scene.image.file), a.casting.promptIdentity, p.id).catch((e: unknown) => ({ ok: true, why: `identity check skipped: ${e instanceof Error ? e.message : String(e)}` }));
    return recordIdentity(p.id, shot.id, route.identityActorId!, verdict);
  };
  let result: Awaited<ReturnType<typeof generateKeyframe>> = first;
  let verdict = await check(first);
  let remade = false;
  if (!verdict.ok && !req.noRemake && req.seed === undefined && remakeAllowed(first.scene.version, 0)) {
    remade = true;
    const latest = await readProject(p.id);
    result = await generateKeyframe(latest, { ...findShot(latest, shot.id), recipe: routed.recipe, refs: { ...findShot(latest, shot.id).refs, characterId: routed.refs.characterId } }, req, prompts);
    if (!result.dryRun) verdict = await check(result);
  }
  return { ...result, project: await readProject(p.id), route, identity: { ...verdict, remade } };
}

/** Save the identity verdict on the newest candidate; a failed one also rejects the shot's image with the reason. */
async function recordIdentity(projectId: string, shotId: string, actorId: string, v: { ok: boolean; why: string }) {
  const latest = await readProject(projectId);
  const cur = findShot(latest, shotId);
  const at = new Date().toISOString();
  const candidates = cur.candidates.map((c, i) => (i === cur.candidates.length - 1 ? { ...c, identity: { ok: v.ok, why: v.why, actorId } } : c));
  const next: Shot = { ...cur, candidates, ...(v.ok ? {} : { imageApproval: decide({ decision: "reject", by: "Studio identity check", notes: `Identity check failed (not ${actorId}): ${v.why}. Remake it.`, pins: { [IMAGE_PIN]: cur.startImage?.sha256 ?? "" }, at }) }) };
  await writeProject(replaceShot(latest, next, at, `identity_check ${shotId} ${v.ok ? "ok" : "failed"}${v.why ? `: ${v.why}` : ""}`));
  return v;
}

/** The shot's actor's master portrait (library), or null when the shot has no actor or the actor has none. */
async function actorMasterFor(shot: Shot): Promise<{ actor: Actor; file: string; bytes: Buffer } | null> {
  const id = shot.refs.characterId;
  if (!id) return null;
  try {
    const a = await readActor(id);
    const file = a.references.masterPortrait;
    return file ? { actor: a, file, bytes: await readFile(path.join(actorDir(id), file)) } : null;
  } catch {
    return null;
  }
}

async function generateKeyframe(p: Project, shot: Shot, req: GenerateRequest, prompts: EnginePrompts = { image: shot.imagePrompt, motion: shot.motionPrompt }) {
  if (!shot.recipe) throw new StudioError("validation", `Shot ${shot.id} has no keyframe recipe.`);
  const files = Object.entries(shot.recipe.inputs).filter((e): e is [string, FileInput] => isFileInput(e[1]));
  // The project's cast is the source of truth for identity: a shot with an actor uses that actor's current master as the reference image of the Qwen-Image-Edit reference recipe (other recipes' file inputs, e.g. inpaint composites, stay as written).
  const master = shot.recipe.id === "qwen-image-edit-2511-reference" && files.some(([k]) => k === "image") ? await actorMasterFor(shot) : null;
  // Actor reference pack: when the actor has APPROVED reference angles, the best match for the shot's camera angle/pose and the front face go in as image2/image3 of the multi-reference variant of the same graph (the master portrait stays image 1).
  // A locked prop with a reference photo takes image 3 (the prompt says so, continuity.ts); the best angle keeps image 2.
  // Words alone drew the pill as a disc in her hand four times.
  const prop = master ? propSheet(shotLocks(p, shot)) : null;
  const angleRefs: ReferenceAngle[] = master ? (await approvedReferenceAngles(master.actor, `${shot.camera.size} ${shot.camera.angle} ${shot.lock.pose} ${shot.imagePrompt} ${shot.beat}`)).slice(0, prop ? 1 : 2) : [];
  const recipeId = angleRefs.length || prop ? MULTIREF_RECIPE : shot.recipe.id;
  const { manifest, workflow } = loadActiveRecipe(recipeId);
  const seed = req.seed ?? (typeof shot.recipe.inputs.seed === "number" ? shot.recipe.inputs.seed : randomSeed());
  const tag = `${p.id}-${shot.id}-${Date.now().toString(36)}`;
  const filenamePrefix = `${UPLOAD_SUBFOLDER}/${p.id}/${shot.id}/${tag}`;
  const values: Record<string, unknown> = { ...shot.recipe.inputs, prompt: prompts.image, seed, filenamePrefix };
  const refKeys = ["image2", "image3"] as const;
  for (const [key, f] of files) values[key] = key === "image" && master ? `dry-run/actor:${shot.refs.characterId}/${master.file}` : `dry-run/${f.$file}`;
  angleRefs.forEach((r, i) => { values[refKeys[i]!] = `dry-run/actor:${shot.refs.characterId}/${r.file}`; });
  // One approved angle: it fills both extra slots (the graph always has three images).
  if (angleRefs.length === 1 && !prop) values.image3 = values.image2;
  if (prop) {
    values.image3 = `dry-run/${prop.file}`;
    if (!angleRefs.length) values.image2 = values.image;
  }
  const referenceAngles = [...angleRefs.map((r) => `${r.angle} v${r.version}`), ...(prop ? [`prop ${prop.name} (${prop.file})`] : [])];
  const sceneId = `${p.id}-${shot.id}`;
  if (req.dryRun) {
    return { dryRun: true as const, sceneId, recipe: { id: manifest.id, version: manifest.version, fingerprint: manifest.fingerprint }, referenceAngles, seed, graph: patchWorkflow(workflow, manifest, values) };
  }
  await assertModelFiles(manifest.requiredModels);
  await assertQueueIdle();
  for (const [key, f] of files) {
    const fromActor = key === "image" ? master : null;
    const bytes = fromActor ? fromActor.bytes : await readFile(projectFile(p.id, f.$file));
    const name = fromActor ? fromActor.file : f.$file;
    values[key] = (await uploadUnique(bytes, uniqueUploadName(tag, key, path.extname(name)), UPLOAD_SUBFOLDER, mimeOf(name))).ref;
  }
  for (const [i, r] of angleRefs.entries()) {
    const key = refKeys[i]!;
    values[key] = (await uploadUnique(await readAngleBytes(master!.actor, r), uniqueUploadName(tag, key, path.extname(r.file)), UPLOAD_SUBFOLDER, mimeOf(r.file))).ref;
  }
  if (angleRefs.length === 1 && !prop) values.image3 = values.image2;
  if (prop) {
    const bytes = await readFile(projectFile(p.id, prop.file)).catch(() => {
      throw new StudioError("validation", `The ${prop.name} reference photo ${prop.file} is missing from project ${p.id}.`);
    });
    values.image3 = (await uploadUnique(bytes, uniqueUploadName(tag, "image3", path.extname(prop.file)), UPLOAD_SUBFOLDER, mimeOf(prop.file))).ref;
    if (!angleRefs.length) values.image2 = values.image;
  }
  const patched = patchWorkflow(workflow, manifest, values);
  const run = await runWorkflow(patched, { label: `keyframe ${shot.id}`, outputNode: manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-project-${tag}`, record: { kind: "keyframe", label: `Keyframe: ${p.displayName} · ${shot.id}`, subject: { type: "shot", id: `${p.id}/${shot.id}` }, manifest } });
  const settings = Object.fromEntries(Object.entries(shot.recipe.inputs).filter(([k]) => k !== "seed"));
  const generation = {
    modelId: manifest.modelIds[0] ?? "unknown",
    recipeId: manifest.id,
    recipeVersion: manifest.version,
    recipeFingerprint: manifest.fingerprint,
    workflowFile: null,
    prompt: prompts.image,
    negative: prompts.negative ?? shot.negativePrompt,
    seed,
    settings: { ...settings, promptId: run.promptId, ...(referenceAngles.length ? { referenceAngles } : {}) },
    identityMethod: manifest.identityMethod ?? "",
  };
  const upload = { bytes: run.bytes, name: run.output.filename, workflow: patched };
  const experimental = Boolean(req.experimental);
  const scene = (await sceneExists(sceneId))
    ? await replaceSceneImage(sceneId, upload, generation, { experimental })
    : await createScene(
        { id: sceneId, kind: shot.refs.characterId ? "talking" : "broll", displayName: `${p.displayName} · ${shot.id}`, description: shot.beat, actorId: shot.refs.characterId, projectId: p.id, generation, dialogue: null, experimental },
        upload,
      );
  const at = new Date().toISOString();
  const candidate: Take = { takeId: nextTakeId(shot, "cand"), kind: "scene", id: scene.id, file: scene.image.file, sha256: scene.image.sha256, version: scene.version, note: shot.imagePrompt, recipeId: manifest.id, recipeFingerprint: manifest.fingerprint, promptId: run.promptId, seed, experimental, source: null, sourceHash: keyframeSource(shot), at };
  // Re-read: a run takes minutes and other shots may have been edited meanwhile; only this shot changes.
  const latest = await readProject(p.id);
  const cur = findShot(latest, shot.id);
  const next = { ...cur, candidates: [...cur.candidates, candidate], startImage: { kind: "scene" as const, id: scene.id, file: null, sha256: null, version: null, note: "" } };
  return { dryRun: false as const, scene, project: await writeProject(replaceShot(latest, next, at, `keyframe_generated ${shot.id} ${scene.id} v${scene.version}`)) };
}

// ---------------------------------------------------------------- clips

async function generateTalking(p: Project, shot: Shot, req: GenerateRequest, prompts: EnginePrompts = { image: shot.imagePrompt, motion: shot.motionPrompt }) {
  if (!shot.refs.characterId) throw new StudioError("validation", `Talking shot ${shot.id} needs refs.characterId.`);
  if (shot.audio?.kind !== "voiceTake") throw new StudioError("validation", `Talking shot ${shot.id} needs an approved voice take as its audio.`);
  const input: CreateUgcClip = {
    id: `${p.id}-${shot.id}-${shot.takes.length + 1}`,
    displayName: `${p.displayName} · ${shot.id}`,
    actorId: shot.refs.characterId,
    sceneId: shot.startImage?.kind === "scene" ? (shot.startImage.id ?? undefined) : undefined,
    voiceId: shot.audio.id ?? undefined,
    takeFile: shot.audio.file ?? undefined,
    experimental: Boolean(req.experimental),
    benchmarkId: req.benchmarkId,
    prompt: prompts.motion || undefined,
    movement: shot.movement,
    negative: prompts.negative || shot.negativePrompt || undefined,
    seed: req.seed,
    aspect: aspectOf(p),
  };
  if (req.dryRun) return { dryRun: true as const, ...(await dryRunTalkingClip(input)) };
  const startSha = shot.startImage ? (await resolveRef(p.id, shot.startImage)).sha256 : null;
  const audioSha = (await resolveRef(p.id, shot.audio)).sha256;
  const runOne = async (inp: CreateUgcClip) => {
    const clip = await generateTalkingClip(inp);
    const mouth = await checkMouth(path.join(ugcDir(clip.id), clip.videoFile), path.join(ugcDir(clip.id), "mouth_check.json"));
    return { clip, mouth };
  };
  const first = await runOne(input);
  const runs: Array<{ clip: Awaited<ReturnType<typeof generateTalkingClip>>; mouth: MouthCheck | null; retry: boolean }> = [{ ...first, retry: false }];
  // A take whose mouth barely moves is retried ONCE with a new seed (both takes are kept; the owner still reviews). An explicit seed means "reproduce exactly": no retry.
  if (first.mouth?.verdict === "flag" && req.seed === undefined) {
    const second = await runOne({ ...input, id: `${input.id}-retry`, seed: (first.clip.seed + 7919) % 2 ** 48 });
    runs.push({ ...second, retry: true });
  }
  const at = new Date().toISOString();
  // Re-read: the GPU run takes minutes and other shots or the edit may have changed meanwhile.
  const latest = await readProject(p.id);
  const cur = findShot(latest, shot.id);
  let takes = cur.takes;
  const made: Take[] = [];
  for (const r of runs) {
    const take: Take = { takeId: nextTakeId({ ...cur, takes }, "take"), kind: "ugc", id: r.clip.id, file: null, sha256: r.clip.pins[CLIP_VIDEO_PIN] ?? null, version: null, note: `${mouthNote(r.mouth)}${r.retry ? " · automatic retry after a flagged take" : ""}`, recipeId: r.clip.recipeId, recipeFingerprint: r.clip.recipeFingerprint, promptId: r.clip.promptId, seed: r.clip.seed, experimental: r.clip.experimental, source: null, sourceHash: clipSource(shot, startSha, audioSha), at };
    takes = [...takes, take];
    made.push(take);
  }
  // Prefer a take that passed the mouth check when the shot has no selection yet.
  const pick = made.find((t) => t.note.startsWith("mouth check: ok")) ?? made[0]!;
  const next = { ...cur, takes, selectedTakeId: cur.selectedTakeId ?? pick.takeId };
  const last = runs[runs.length - 1]!;
  return { dryRun: false as const, clip: last.clip, mouth: runs.map((r) => ({ clipId: r.clip.id, check: r.mouth })), project: await writeProject(replaceShot(latest, next, at, `clip_generated ${shot.id} ${runs.map((r) => r.clip.id).join(", ")}`)) };
}

async function generateBroll(p: Project, shot: Shot, req: GenerateRequest, prompts: EnginePrompts = { image: shot.imagePrompt, motion: shot.motionPrompt }) {
  if (!shot.startImage) throw new StudioError("validation", `B-roll shot ${shot.id} needs a start image.`);
  const start = await resolveRef(p.id, shot.startImage);
  if (!start.isImage) throw new StudioError("validation", `B-roll shot ${shot.id}: start image is not an image.`);
  const gate = enforceGate(`B-roll clip for shot ${shot.id}`, start.checks, { experimental: req.experimental });
  const recipeId = resolveBrollRecipe(req.recipeId, shot.motionRecipeId);
  const { manifest, workflow } = loadActiveRecipe(recipeId);
  const takeId = nextTakeId(shot, "take");
  const tag = `${p.id}-${shot.id}-${takeId}-${Date.now().toString(36)}`;
  const filenamePrefix = `${UPLOAD_SUBFOLDER}/${p.id}/${shot.id}/${tag}`;
  const seed = req.seed ?? randomSeed();
  const plan = (refs: { imageRef: string; audioRef: string }) =>
    planBroll(recipeId, { jobTag: tag, ...refs, durationS: shot.durationS, prompt: prompts.motion, negative: prompts.negative ?? shot.negativePrompt, seed, aspect: aspectOf(p), filenamePrefix });
  if (req.dryRun) {
    const pl = plan({ imageRef: `dry-run/${path.basename(start.path)}`, audioRef: "dry-run/silence.wav" });
    return { dryRun: true as const, experimental: gate.experimental, unapprovedInputs: gate.unapproved, recipe: { id: manifest.id, version: manifest.version, fingerprint: manifest.fingerprint }, seed, expected: pl.expected, graph: patchWorkflow(workflow, manifest, pl.values) };
  }
  await assertModelFiles(manifest.requiredModels);
  await assertQueueIdle();
  const image = await uploadUnique(await readFile(start.path), uniqueUploadName(tag, "start", path.extname(start.path)), UPLOAD_SUBFOLDER, mimeOf(start.path));
  const silent = plan({ imageRef: "", audioRef: "" }).needsSilentAudio;
  const wav = silent ? await uploadUnique(silentWav(shot.durationS), uniqueUploadName(tag, "silence", "wav"), UPLOAD_SUBFOLDER, "audio/wav") : null;
  const pl = plan({ imageRef: image.ref, audioRef: wav?.ref ?? "" });
  const patched = patchWorkflow(workflow, manifest, pl.values);
  const run = await runWorkflow(patched, { label: `b-roll ${shot.id}`, outputNode: manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-project-${tag}`, record: { kind: "broll-clip", label: `B-roll clip: ${p.displayName} · ${shot.id}`, subject: { type: "shot", id: `${p.id}/${shot.id}`, detail: takeId }, manifest } });
  const file = `shots/${shot.id}/${takeId}.mp4`;
  await writeBufferExclusive(projectFile(p.id, file), run.bytes);
  await writeJsonAtomic(projectFile(p.id, `shots/${shot.id}/${takeId}.workflow.api.json`), patched);
  await writeJsonAtomic(projectFile(p.id, `shots/${shot.id}/${takeId}.json`), { expected: pl.expected, repro: pl.repro, start: { path: start.path, sha256: start.sha256 }, unapprovedInputs: gate.unapproved, comfyOutput: run.output, elapsedMs: run.elapsedMs });
  const at = new Date().toISOString();
  const take: Take = { takeId, kind: "file", id: null, file, sha256: sha256(run.bytes), version: null, note: "", recipeId: manifest.id, recipeFingerprint: manifest.fingerprint, promptId: run.promptId, seed, experimental: gate.experimental, source: null, sourceHash: clipSource(shot, start.sha256, null), at };
  const latest = await readProject(p.id);
  const cur = findShot(latest, shot.id);
  const next = { ...cur, takes: [...cur.takes, take], selectedTakeId: cur.selectedTakeId ?? takeId };
  return { dryRun: false as const, take, project: await writeProject(replaceShot(latest, next, at, `clip_generated ${shot.id} ${takeId}`)) };
}
