/**
 * Talking-clip orchestrator. Sequences the single-purpose services; holds no
 * engine, upload, polling, approval or validation logic itself.
 * Order: recipe -> inputs -> approval gate -> GPU preflight -> render -> save.
 */
import path from "node:path";
import { fetchSystemStats, queuePrompt, viewFile } from "@/lib/comfy/client";
import { StudioError } from "@/lib/comfy/errors";
import { pickOutput, uniqueUploadName, uploadUnique, waitForPrompt } from "@/lib/comfy/jobs";
import type { RecipeManifest } from "@/lib/comfy/types";
import { writeActor } from "@/lib/actors/store";
import { getLipSyncEngine, type LipSyncEngine } from "@/lib/lipsync/engine";
import { sha256 } from "@/lib/media/hash";
import { initialQuality } from "@/lib/quality/schema";
import { assertBenchmarkCurrent, loadBenchmark, type Benchmark } from "@/lib/recipes/benchmark";
import { loadRecipe } from "@/lib/recipes/load";
import { assertLicensed, assertModelFiles, assertQueueIdle, assertRecipeActive } from "@/lib/recipes/preflight";
import { patchWorkflow } from "@/lib/recipes/validate";
import { writeBufferExclusive, writeJsonAtomic } from "@/lib/storage/atomic";
import { assertSafeId } from "@/lib/storage/paths";
import { CLIP_VIDEO_PIN, gateTalkingInputs } from "./gate";
import { resolveTalkingInputs } from "./inputs";
import { runTechnicalValidationSafe } from "./review";
import { defaultTalkingPrompt, type CreateUgcClip, type UgcClip } from "./schema";
import { ensureUgcRoot, ugcClipExists, ugcDir, writeUgcClip } from "./store";

const TIMEOUT_MS = 20 * 60_000;

function clipStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `clip-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function resolveBenchmark(id: string | undefined, engine: LipSyncEngine, manifest: RecipeManifest): Benchmark | null {
  if (!id) return null;
  const b = loadBenchmark(manifest.id, id);
  if (b.engineId !== engine.id) throw new StudioError("validation", `Benchmark ${b.id} is for engine ${b.engineId}, not ${engine.id}.`);
  assertBenchmarkCurrent(b, manifest);
  return b;
}

export async function generateTalkingClip(input: CreateUgcClip): Promise<UgcClip> {
  const engine = getLipSyncEngine(input.engineId);
  assertLicensed(engine.modelId);
  const { manifest, workflow } = loadRecipe(engine.recipeId);
  assertRecipeActive(manifest);
  const benchmark = resolveBenchmark(input.benchmarkId, engine, manifest);

  const ready = await ensureUgcRoot();
  if (!ready.ok) throw new StudioError("unknown", `UGC library is unavailable: ${ready.error}`);
  const id = assertSafeId(input.id?.trim() || clipStamp());
  if (await ugcClipExists(id)) throw new StudioError("validation", `Clip "${id}" already exists; clips are never overwritten.`);

  // Approval gate: refuse unapproved inputs before any GPU work (unless explicitly experimental).
  const src = await resolveTalkingInputs(input);
  const gate = await gateTalkingInputs(src, input.experimental);

  await assertModelFiles(manifest.requiredModels);
  await assertQueueIdle();

  const seed = input.seed ?? benchmark?.defaults.seed ?? Math.floor(Math.random() * 2 ** 48);
  const prompt = input.prompt?.trim() || defaultTalkingPrompt(src.actor.presentation.subject, src.actor.presentation.pronoun);
  const negative = input.negative?.trim() ?? benchmark?.defaults.negative ?? "";
  const filenamePrefix = `studio/ugc/${id}/talk`;

  const image = await uploadUnique(src.portrait, uniqueUploadName(id, "portrait", path.extname(src.portraitName)), "studio/ugc", "image/png");
  const audio = await uploadUnique(src.audio, uniqueUploadName(id, "audio", "wav"), "studio/ugc", "audio/wav");

  const plan = engine.plan({
    jobTag: id,
    imageRef: image.ref,
    audioRef: audio.ref,
    audioDurationS: src.wav.durationS,
    prompt,
    negative,
    seed,
    aspect: input.aspect ?? "9:16",
    filenamePrefix,
  });
  const patched = patchWorkflow(workflow, manifest, plan.values);

  const stats = await fetchSystemStats();
  const started = Date.now();
  const promptId = await queuePrompt(patched, `studio-ugc-${id}`);
  const entry = await waitForPrompt(promptId, { label: "talking-clip", timeoutMs: TIMEOUT_MS });
  const output = pickOutput(entry, manifest.outputNode ?? "26", filenamePrefix);
  const bytes = await viewFile(output);
  const elapsedMs = Date.now() - started;

  const videoFile = "clip.mp4";
  const dir = ugcDir(id);
  await writeBufferExclusive(path.join(dir, videoFile), bytes);
  await writeJsonAtomic(path.join(dir, "workflow.api.json"), patched);

  const now = new Date().toISOString();
  const clipSha = sha256(bytes);
  const meta = output.metadata as { width?: number; height?: number; duration?: number; fps?: number; frame_count?: number } | undefined;
  const clip: UgcClip = {
    schema: "studio.ugc-clip.v2",
    id,
    displayName: input.displayName?.trim() || `Talking clip (${src.actor.displayName})`,
    actorId: src.actor.id,
    voiceId: src.voice.id,
    takeFile: src.takeFile,
    videoFile,
    posterFile: null,
    prompt,
    negative,
    seed,
    engineId: engine.id,
    recipeId: manifest.id,
    recipeFingerprint: manifest.fingerprint,
    promptId,
    width: meta?.width ?? plan.expected.width,
    height: meta?.height ?? plan.expected.height,
    durationS: meta?.duration ?? plan.expected.trimS,
    fps: plan.expected.fps,
    frameCount: meta?.frame_count ?? plan.expected.frames,
    elapsedMs,
    createdAt: now,
    updatedAt: now,
    approval: { status: "pending_review", by: null, at: null },
    quality: initialQuality(),
    repro: {
      ...plan.repro,
      expected: plan.expected,
      recipeVersion: manifest.version,
      benchmark: benchmark ? { id: benchmark.id, version: benchmark.version } : null,
      comfyui: stats.system?.comfyui_version ?? "unknown",
      conditioning: { source: src.scene ? "scene" : "masterPortrait", file: src.portraitName, sceneVersion: src.scene?.version ?? null },
      takeText: src.takeText,
      voice: { id: src.voice.id, engine: src.voice.engine, characteristics: src.voice.characteristics, takeSource: src.take.source ?? null },
      unapprovedInputs: gate.unapproved,
      sha256: { ...src.sha256, clip: clipSha },
      uploads: { image: image.ref, audio: audio.ref },
      comfyOutput: { filename: output.filename, subfolder: output.subfolder, metadata: output.metadata ?? null },
      workflowFile: "workflow.api.json",
    },
    sourcePending: {
      portrait: src.actor.approval.status !== "approved",
      voice: src.voice.approval.status !== "approved",
    },
    sceneId: src.scene?.id ?? null,
    experimental: gate.experimental,
    pins: { ...gate.pins, [CLIP_VIDEO_PIN]: clipSha },
    job: { status: "success" },
  };
  await writeUgcClip(clip);

  src.actor.updatedAt = now;
  src.actor.productionHistory.push({ at: now, event: "talking_clip_generated", detail: `${id} ${promptId}${gate.experimental ? " (experimental)" : ""}` });
  await writeActor(src.actor); // approval unchanged

  // Technical validation is automatic; production approval never is.
  return runTechnicalValidationSafe(id);
}
