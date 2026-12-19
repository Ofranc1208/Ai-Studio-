/**
 * Shot generation through recipes (the Production Engine's project entry point). Every step reads
 * its plan from production/plan.ts (the one path from the contract to the submitted graph), so a
 * dry run, the real run, the freshness check and the Generation Inspector all see the same thing:
 *  - keyframe: references assigned to the recipe's real slots, compiled prompt, negative where the
 *    recipe applies it -> a versioned scene record (scenes keep their own approval);
 *  - clip, talking: the existing talking-clip orchestrator (UGC record);
 *  - clip, broll-i2v: the b-roll recipe with a silent track, saved as a project take.
 * Each run writes a generation record (production/record.ts). One GPU job at a time (holdGpu, the same lock as the queues).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readActor } from "@/lib/actors/store";
import { actorDir } from "@/lib/actors/store";
import { StudioError } from "@/lib/comfy/errors";
import { runWorkflow, uniqueUploadName, uploadUnique } from "@/lib/comfy/jobs";
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";
import { sha256 } from "@/lib/media/hash";
import { silentWav } from "@/lib/media/wav";
import { planClip, planKeyframe, loadFacts, type KeyframePlan } from "@/lib/production/plan";
import { buildRecord, writeRecord } from "@/lib/production/record";
import { slotRoleLabels } from "@/lib/production/references";
import type { ResolveFacts } from "@/lib/production/resolve";
import { approvalCheck, enforceGate } from "@/lib/quality/approval";
import { checkMouth, mouthNote, type MouthCheck } from "@/lib/quality/mouth";
import { loadRecipe } from "@/lib/recipes/load";
import { holdGpu } from "@/lib/projects/gpu-lock";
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
import { assertLocks, lockedActorId, shotLocks } from "./continuity";
import { actorFacts } from "./continuity-store";
import { defaultIdentityJudge, identityExpect, type IdentityJudge, type IdentityVerdict } from "./identity-check";
import { planBroll, type BrollRecipeId } from "./motion";
import { IMAGE_PIN, resolveRef } from "./refs";
import type { Project, Shot, Take } from "./schema";
import { findShot, nextTakeId, replaceShot } from "./shots";
import { refuseCoveredCut } from "@/lib/platforms/youtube-shorts/production-manager/guard";
import { shotWithStillRecipe } from "@/lib/platforms/youtube-shorts/production-manager/preview";
import { projectFile, readProject, writeProject } from "./store";

export type GenerateRequest = { step: "keyframe" | "clip"; dryRun?: boolean; experimental?: boolean; seed?: number; benchmarkId?: string; /** B-roll motion recipe override (see motion.ts). */ recipeId?: string; visualRevision?: string; sharedShotIds?: string[] };

/** picture is not part of the HTTP body. Only generatePicture passes it, and that path defers the project write. */
export type ShotControl = { picture?: boolean; blankLabel?: boolean };

const TIMEOUT_MS = 20 * 60_000;
const UPLOAD_SUBFOLDER = "studio/projects";

const aspectOf = (p: Project): "9:16" | "16:9" => (p.format.height >= p.format.width ? "9:16" : "16:9");
const randomSeed = () => Math.floor(Math.random() * 2 ** 32);
const mimeOf = (file: string) => (/\.png$/i.test(file) ? "image/png" : /\.jpe?g$/i.test(file) ? "image/jpeg" : /\.wav$/i.test(file) ? "audio/wav" : "application/octet-stream");

function loadActiveRecipe(id: string): { manifest: RecipeManifest; workflow: ComfyApiWorkflow } {
  const r = loadRecipe(id);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  return r;
}

export async function generateShot(projectId: string, shotId: string, req: GenerateRequest, control?: ShotControl) {
  if (req.step === "keyframe" && !req.dryRun && !control?.picture) await refuseCoveredCut(projectId, shotId);
  const p = await readProject(projectId);
  const shot = findShot(p, shotId);
  const facts = await loadFacts(p);
  if (req.step === "keyframe") return generateLockedKeyframe(p, shot, req, {}, facts, control);
  if (shot.technique === "talking") return generateTalking(p, shot, req, facts);
  if (shot.technique === "broll-i2v") return generateBroll(p, shot, req, facts);
  throw new StudioError("validation", `Shot ${shot.id} (${shot.technique}) has no clip step; the editor animates it.`);
}

// ---------------------------------------------------------------- keyframe

export type LockedKeyframeDeps = { identityJudge?: IdentityJudge | null };

/**
 * Continuity-locked keyframe: validate the shot's locks (missing or contradictory ones block),
 * build the plan (routing, references, compiled prompts), render, then run the advisory identity
 * check against the portrait and this shot's own locks. The report is saved on the candidate for
 * the owner; nothing is rejected, approved or remade automatically.
 */
export async function generateLockedKeyframe(p: Project, shot: Shot, req: GenerateRequest, deps: LockedKeyframeDeps = {}, facts?: ResolveFacts, control?: ShotControl) {
  const picture = Boolean(control?.picture);
  const preparedShot = picture ? shotWithStillRecipe(p, shot) : shot;
  const source = control?.blankLabel && preparedShot.imagePrompt
    ? { ...preparedShot, imagePrompt: preparedShot.imagePrompt.replace(/["“][^"“”]+["”]/g, " ").replace(/\s+/g, " ").trim() }
    : preparedShot;
  const actorId = lockedActorId(p, source);
  assertLocks(p, source, await actorFacts([actorId]));
  const f = facts ?? (await loadFacts(p));
  let plan = await planKeyframe(p, source, f);
  if (!req.dryRun && plan.references.conflict.length) throw new StudioError("validation", plan.references.conflict.join("; "));
  let base = p;
  let prepared = source;
  if (!req.dryRun && plan.routed.recipe!.id !== source.recipe?.id) {
    if (picture) {
      prepared = { ...source, recipe: plan.routed.recipe };
      plan = await planKeyframe(p, prepared, f);
    } else {
      // the run moves this shot to another recipe: save that on the shot so the card, the stale check and the next run agree
      const at = new Date().toISOString();
      base = await writeProject(replaceShot(p, { ...source, recipe: plan.routed.recipe }, at, `recipe_routed ${source.id} ${source.recipe?.id ?? "none"} -> ${plan.routed.recipe!.id} (${plan.route.why})`));
      prepared = findShot(base, shot.id);
      plan = await planKeyframe(base, prepared, f);
    }
  }
  const made = await generateKeyframe(base, prepared, req, plan, picture);
  if (made.dryRun || ("deferred" in made && made.deferred)) return made;
  const judge = deps.identityJudge === undefined ? defaultIdentityJudge() : deps.identityJudge;
  const identityActorId = plan.route.identityActorId;
  if (!identityActorId || !judge) return { ...made, identity: null };
  const a = await readActor(identityActorId);
  const portrait = path.join(actorDir(a.id), a.references.masterPortrait ?? "");
  const expect = identityExpect(a.casting.promptIdentity, shotLocks(p, shot));
  const verdict = await judge(portrait, sceneFile(made.scene.id, made.scene.image.file), expect, p.id).catch((e: unknown): IdentityVerdict => ({ ok: false, error: true, why: `not checked: ${e instanceof Error ? e.message : String(e)}` }));
  await recordIdentity(p.id, shot.id, identityActorId, verdict);
  return { ...made, project: await readProject(p.id), identity: verdict };
}

/** Save the advisory identity report on the newest candidate (no approval or rejection is written). */
async function recordIdentity(projectId: string, shotId: string, actorId: string, v: IdentityVerdict) {
  const latest = await readProject(projectId);
  const cur = findShot(latest, shotId);
  const at = new Date().toISOString();
  const candidates = cur.candidates.map((c, i) => (i === cur.candidates.length - 1 ? { ...c, identity: { ok: v.ok, why: v.why, error: Boolean(v.error), at, actorId } } : c));
  await writeProject(replaceShot(latest, { ...cur, candidates }, at, `identity_check ${shotId} ${v.error ? "not checked" : v.ok ? "ok" : "flagged"}${v.why ? `: ${v.why}` : ""}`));
}

/** The negative a recipe really receives: empty when it has no negative input (D10). */
export const sentNegative = (plan: Pick<KeyframePlan, "values">): string => (typeof plan.values.negative === "string" ? plan.values.negative : "");

async function generateKeyframe(p: Project, shot: Shot, req: GenerateRequest, plan: KeyframePlan, deferProjectWrite = false) {
  const { manifest, workflow } = loadActiveRecipe(plan.recipe.id);
  const seed = req.seed ?? (typeof shot.recipe?.inputs.seed === "number" ? shot.recipe.inputs.seed : randomSeed());
  const tag = `${p.id}-${shot.id}-${Date.now().toString(36)}`;
  const filenamePrefix = `${UPLOAD_SUBFOLDER}/${p.id}/${shot.id}/${tag}`;
  const values: Record<string, unknown> = { ...plan.values, seed, filenamePrefix };
  for (const s of plan.references.slots) values[s.key] = s.source === "repeat" ? values[s.id] : `dry-run/${s.source}:${s.id}/${path.basename(s.path)}`;
  for (const [k, f] of plan.files) values[k] = `dry-run/${f}`;
  const sceneId = `${p.id}-${shot.id}`;
  const summary = { sceneId, recipe: plan.recipe, route: plan.route, references: plan.references.slots.map((s) => ({ key: s.key, source: s.source, id: s.id, label: s.label, role: s.role, why: s.why })), dropped: plan.references.dropped, conflict: plan.references.conflict, seed, negative: sentNegative(plan), negativeUse: plan.compiled.negativeUse.image, notes: plan.compiled.notes };
  if (plan.references.conflict.length) {
    if (req.dryRun) {
      const graph = patchWorkflow(workflow, manifest, values);
      return { dryRun: true as const, ...summary, graph, blocked: true as const };
    }
    throw new StudioError("validation", plan.references.conflict.join("; "));
  }
  if (req.dryRun) {
    const graph = patchWorkflow(workflow, manifest, values);
    const record = buildRecord({ kind: "keyframe", projectId: p.id, shot, versionId: null, contract: plan.contract, resolved: plan.resolved, route: plan.route, references: plan.references, compiled: plan.compiled, manifest, capabilities: plan.caps, graph, seed, run: null, sourceHash: plan.sourceHash, visualRevision: req.visualRevision, sharedShotIds: req.sharedShotIds });
    return { dryRun: true as const, ...summary, graph, record };
  }
  await assertModelFiles(manifest.requiredModels);
  const releaseGpuJob = holdGpu(`generate ${p.id}/${shot.id}`);
  try {
  await assertQueueIdle();
  for (const s of plan.references.slots) {
    if (s.source === "repeat") continue;
    values[s.key] = (await uploadUnique(await readFile(s.path), uniqueUploadName(tag, s.key, path.extname(s.path)), UPLOAD_SUBFOLDER, mimeOf(s.path))).ref;
  }
  for (const s of plan.references.slots) if (s.source === "repeat") values[s.key] = values[s.id];
  for (const [k, f] of plan.files) {
    const bytes = await readFile(projectFile(p.id, f)).catch(() => { throw new StudioError("validation", `The file ${f} for input ${k} is missing from project ${p.id}.`); });
    values[k] = (await uploadUnique(bytes, uniqueUploadName(tag, k, path.extname(f)), UPLOAD_SUBFOLDER, mimeOf(f))).ref;
  }
  const patched = patchWorkflow(workflow, manifest, values);
  const run = await runWorkflow(patched, { label: `keyframe ${shot.id}`, outputNode: manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-project-${tag}`, record: { kind: "keyframe", label: `Keyframe: ${p.displayName} · ${shot.id}`, subject: { type: "shot", id: `${p.id}/${shot.id}` }, manifest, roles: slotRoleLabels(plan.references.slots) } });
  const negative = sentNegative(plan);
  const generation = {
    modelId: manifest.modelIds[0] ?? "unknown",
    recipeId: manifest.id,
    recipeVersion: manifest.version,
    recipeFingerprint: manifest.fingerprint,
    workflowFile: null,
    prompt: plan.compiled.image,
    negative,
    seed,
    settings: { promptId: run.promptId, references: summary.references.map((r) => `${r.key}: ${r.label}`), negativeUse: plan.compiled.negativeUse.image, ...(!negative && plan.compiled.negative ? { negativeNotApplied: plan.compiled.negative } : {}) },
    identityMethod: manifest.identityMethod ?? "",
  };
  const upload = { bytes: run.bytes, name: run.output.filename, workflow: patched };
  const experimental = Boolean(req.experimental);
  const scene = (await sceneExists(sceneId))
    ? await replaceSceneImage(sceneId, upload, generation, { experimental })
    : await createScene(
        { id: sceneId, kind: plan.routed.refs.characterId ? "talking" : "broll", displayName: `${p.displayName} · ${shot.id}`, description: shot.beat, actorId: plan.routed.refs.characterId, projectId: p.id, generation, dialogue: null, experimental },
        upload,
      );
  const at = new Date().toISOString();
  const takeId = nextTakeId(shot, "cand");
  const recordFile = await writeRecord(buildRecord({ kind: "keyframe", projectId: p.id, shot, versionId: takeId, contract: plan.contract, resolved: plan.resolved, route: plan.route, references: plan.references, compiled: plan.compiled, manifest, capabilities: plan.caps, graph: patched, seed, run: { promptId: run.promptId, elapsedMs: run.elapsedMs, output: run.output }, sourceHash: plan.sourceHash, at, visualRevision: req.visualRevision, sharedShotIds: req.sharedShotIds }));
  const candidate: Take = { takeId, kind: "scene", id: scene.id, file: scene.image.file, sha256: scene.image.sha256, version: scene.version, note: shot.imagePrompt, recipeId: manifest.id, recipeFingerprint: manifest.fingerprint, promptId: run.promptId, seed, experimental, source: null, sourceHash: plan.sourceHash, references: plan.references.slots.map((s) => ({ key: s.key, source: s.source, id: s.id, sha256: s.sha256 })), recordFile, at };
  if (deferProjectWrite) return { dryRun: false as const, deferred: true as const, scene, candidate, recipe: shot.recipe, imagePrompt: shot.imagePrompt };
  // Re-read: a run takes minutes and other shots may have been edited meanwhile; only this shot changes.
  const latest = await readProject(p.id);
  const cur = findShot(latest, shot.id);
  const next = { ...cur, candidates: [...cur.candidates, candidate], startImage: { kind: "scene" as const, id: scene.id, file: null, sha256: null, version: null, note: "" } };
  return { dryRun: false as const, scene, project: await writeProject(replaceShot(latest, next, at, `keyframe_generated ${shot.id} ${scene.id} v${scene.version}`)) };
  } finally { releaseGpuJob(); }
}

// ---------------------------------------------------------------- clips

async function generateTalking(p: Project, shot: Shot, req: GenerateRequest, facts: ResolveFacts) {
  if (!shot.refs.characterId) throw new StudioError("validation", `Talking shot ${shot.id} needs refs.characterId.`);
  if (shot.audio?.kind !== "voiceTake") throw new StudioError("validation", `Talking shot ${shot.id} needs an approved voice take as its audio.`);
  const startSha = shot.startImage ? (await resolveRef(p.id, shot.startImage).catch(() => null))?.sha256 ?? null : null;
  const audioSha = (await resolveRef(p.id, shot.audio).catch(() => null))?.sha256 ?? null;
  const plan = planClip(p, shot, facts, startSha, audioSha);
  let imagePath: string | undefined;
  if (shot.startImage?.kind === "file") {
    const start = await resolveRef(p.id, shot.startImage);
    if (!start.isImage) throw new StudioError("validation", `Talking shot ${shot.id}: start image is not an image.`);
    enforceGate(`Talking clip for shot ${shot.id}`, [...start.checks, approvalCheck(`shot ${shot.id} image`, shot.imageApproval, { [IMAGE_PIN]: start.sha256 })], { experimental: req.experimental });
    imagePath = start.path;
  }
  const input: CreateUgcClip = {
    id: `${p.id}-${shot.id}-${shot.takes.length + 1}`,
    displayName: `${p.displayName} · ${shot.id}`,
    actorId: shot.refs.characterId,
    sceneId: shot.startImage?.kind === "scene" ? (shot.startImage.id ?? undefined) : undefined,
    imagePath,
    voiceId: shot.audio.id ?? undefined,
    takeFile: shot.audio.file ?? undefined,
    experimental: Boolean(req.experimental),
    benchmarkId: req.benchmarkId,
    prompt: plan.compiled.motion || undefined,
    movement: shot.movement,
    negative: plan.compiled.negative || undefined,
    seed: req.seed,
    aspect: aspectOf(p),
  };
  if (req.dryRun) return { dryRun: true as const, compiled: plan.compiled, ...(await dryRunTalkingClip(input)) };
  const releaseGpuJob = holdGpu(`generate ${p.id}/${shot.id}`);
  try {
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
  const latest = await readProject(p.id);
  const cur = findShot(latest, shot.id);
  let takes = cur.takes;
  const made: Take[] = [];
  const { manifest } = loadRecipe(plan.recipe.id);
  for (const r of runs) {
    const takeId = nextTakeId({ ...cur, takes }, "take");
    const graph = JSON.parse(await readFile(path.join(ugcDir(r.clip.id), "workflow.api.json"), "utf8").catch(() => "{}")) as ComfyApiWorkflow;
    const recordFile = await writeRecord(buildRecord({ kind: "clip", projectId: p.id, shot, versionId: takeId, contract: plan.contract, resolved: plan.resolved, route: null, references: null, compiled: plan.compiled, manifest, capabilities: plan.caps, graph, seed: r.clip.seed, run: { promptId: r.clip.promptId ?? "", elapsedMs: null, output: { clipId: r.clip.id } }, sourceHash: plan.sourceHash, at }));
    const take: Take = { takeId, kind: "ugc", id: r.clip.id, file: null, sha256: r.clip.pins[CLIP_VIDEO_PIN] ?? null, version: null, note: `${mouthNote(r.mouth)}${r.retry ? " · automatic retry after a flagged take" : ""}`, recipeId: r.clip.recipeId, recipeFingerprint: r.clip.recipeFingerprint, promptId: r.clip.promptId, seed: r.clip.seed, experimental: r.clip.experimental, source: null, sourceHash: plan.sourceHash, recordFile, at };
    takes = [...takes, take];
    made.push(take);
  }
  const pick = made.find((t) => t.note.startsWith("mouth check: ok")) ?? made[0]!;
  const next = { ...cur, takes, selectedTakeId: cur.selectedTakeId ?? pick.takeId };
  const last = runs[runs.length - 1]!;
  return { dryRun: false as const, clip: last.clip, mouth: runs.map((r) => ({ clipId: r.clip.id, check: r.mouth })), project: await writeProject(replaceShot(latest, next, at, `clip_generated ${shot.id} ${runs.map((r) => r.clip.id).join(", ")}`)) };
  } finally { releaseGpuJob(); }
}

async function generateBroll(p: Project, shot: Shot, req: GenerateRequest, facts: ResolveFacts) {
  if (!shot.startImage) throw new StudioError("validation", `B-roll shot ${shot.id} needs a start image.`);
  const start = await resolveRef(p.id, shot.startImage);
  if (!start.isImage) throw new StudioError("validation", `B-roll shot ${shot.id}: start image is not an image.`);
  const gate = enforceGate(`B-roll clip for shot ${shot.id}`, start.checks, { experimental: req.experimental });
  const plan = planClip(p, shot, facts, start.sha256, null, req.recipeId);
  const recipeId = plan.recipe.id as BrollRecipeId;
  const { manifest, workflow } = loadActiveRecipe(recipeId);
  const takeId = nextTakeId(shot, "take");
  const tag = `${p.id}-${shot.id}-${takeId}-${Date.now().toString(36)}`;
  const filenamePrefix = `${UPLOAD_SUBFOLDER}/${p.id}/${shot.id}/${tag}`;
  const seed = req.seed ?? randomSeed();
  // the source clip may be longer than its cut (clipS); the edit trims it
  const pl = (refs: { imageRef: string; audioRef: string }) =>
    planBroll(recipeId, { jobTag: tag, ...refs, durationS: plan.resolved.clipS, prompt: plan.compiled.motion, negative: plan.compiled.negative, seed, aspect: aspectOf(p), filenamePrefix });
  if (req.dryRun) {
    const dry = pl({ imageRef: `dry-run/${path.basename(start.path)}`, audioRef: "dry-run/silence.wav" });
    const graph = patchWorkflow(workflow, manifest, dry.values);
    const record = buildRecord({ kind: "clip", projectId: p.id, shot, versionId: null, contract: plan.contract, resolved: plan.resolved, route: null, references: null, compiled: plan.compiled, manifest, capabilities: plan.caps, graph, seed, run: null, sourceHash: plan.sourceHash });
    return { dryRun: true as const, experimental: gate.experimental, unapprovedInputs: gate.unapproved, recipe: plan.recipe, seed, expected: dry.expected, negativeUse: plan.compiled.negativeUse.motion, graph, record };
  }
  await assertModelFiles(manifest.requiredModels);
  const releaseGpuJob = holdGpu(`generate ${p.id}/${shot.id}`);
  try {
  await assertQueueIdle();
  const image = await uploadUnique(await readFile(start.path), uniqueUploadName(tag, "start", path.extname(start.path)), UPLOAD_SUBFOLDER, mimeOf(start.path));
  const silent = pl({ imageRef: "", audioRef: "" }).needsSilentAudio;
  const wav = silent ? await uploadUnique(silentWav(plan.resolved.clipS), uniqueUploadName(tag, "silence", "wav"), UPLOAD_SUBFOLDER, "audio/wav") : null;
  const run1 = pl({ imageRef: image.ref, audioRef: wav?.ref ?? "" });
  const patched = patchWorkflow(workflow, manifest, run1.values);
  const run = await runWorkflow(patched, { label: `b-roll ${shot.id}`, outputNode: manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-project-${tag}`, record: { kind: "broll-clip", label: `B-roll clip: ${p.displayName} · ${shot.id}`, subject: { type: "shot", id: `${p.id}/${shot.id}`, detail: takeId }, manifest } });
  const file = `shots/${shot.id}/${takeId}.mp4`;
  await writeBufferExclusive(projectFile(p.id, file), run.bytes);
  await writeJsonAtomic(projectFile(p.id, `shots/${shot.id}/${takeId}.workflow.api.json`), patched);
  await writeJsonAtomic(projectFile(p.id, `shots/${shot.id}/${takeId}.json`), { expected: run1.expected, repro: run1.repro, start: { path: start.path, sha256: start.sha256 }, unapprovedInputs: gate.unapproved, comfyOutput: run.output, elapsedMs: run.elapsedMs });
  const at = new Date().toISOString();
  const recordFile = await writeRecord(buildRecord({ kind: "clip", projectId: p.id, shot, versionId: takeId, contract: plan.contract, resolved: plan.resolved, route: null, references: null, compiled: plan.compiled, manifest, capabilities: plan.caps, graph: patched, seed, run: { promptId: run.promptId, elapsedMs: run.elapsedMs, output: run.output }, sourceHash: plan.sourceHash, at }));
  const take: Take = { takeId, kind: "file", id: null, file, sha256: sha256(run.bytes), version: null, note: "", recipeId: manifest.id, recipeFingerprint: manifest.fingerprint, promptId: run.promptId, seed, experimental: gate.experimental, source: null, sourceHash: plan.sourceHash, recordFile, at };
  const latest = await readProject(p.id);
  const cur = findShot(latest, shot.id);
  const next = { ...cur, takes: [...cur.takes, take], selectedTakeId: cur.selectedTakeId ?? takeId };
  return { dryRun: false as const, take, project: await writeProject(replaceShot(latest, next, at, `clip_generated ${shot.id} ${takeId}`)) };
  } finally { releaseGpuJob(); }
}
