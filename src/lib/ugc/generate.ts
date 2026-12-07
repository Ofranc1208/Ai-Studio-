/**
 * Talking-clip orchestrator. Sequences the single-purpose services; holds no
 * engine, upload, polling, approval or validation logic itself.
 * Order: plan (recipe, inputs, approval gate) -> GPU preflight -> upload -> run -> save -> validate.
 */
import path from "node:path";
import { fetchSystemStats } from "@/lib/comfy/client";
import { StudioError } from "@/lib/comfy/errors";
import { runWorkflow, uniqueUploadName, uploadUnique, type WorkflowRun } from "@/lib/comfy/jobs";
import { writeActor } from "@/lib/actors/store";
import type { LipSyncPlan } from "@/lib/lipsync/engine";
import { sha256 } from "@/lib/media/hash";
import { initialQuality } from "@/lib/quality/schema";
import { holdGpu } from "@/lib/projects/gpu-lock";
import { assertModelFiles, assertQueueIdle } from "@/lib/recipes/preflight";
import { writeBufferExclusive, writeJsonAtomic } from "@/lib/storage/atomic";
import { CLIP_VIDEO_PIN } from "./gate";
import { planGraph, prepareTalkingClip, type PreparedClip } from "./plan";
import { runTechnicalValidationSafe } from "./review";
import type { CreateUgcClip, UgcClip } from "./schema";
import { ensureUgcRoot, ugcDir, writeUgcClip } from "./store";

const TIMEOUT_MS = 20 * 60_000;

export async function generateTalkingClip(input: CreateUgcClip): Promise<UgcClip> {
  const ready = await ensureUgcRoot();
  if (!ready.ok) throw new StudioError("unknown", `UGC library is unavailable: ${ready.error}`);
  // Approval gate runs here: unapproved inputs are refused before any GPU work (unless explicitly experimental).
  const prep = await prepareTalkingClip(input);

  await assertModelFiles(prep.manifest.requiredModels);
  const releaseGpuJob = holdGpu(`ugc ${prep.id}`);
  try {
  await assertQueueIdle();

  const image = await uploadUnique(prep.src.portrait, uniqueUploadName(prep.id, "portrait", path.extname(prep.src.portraitName)), "studio/ugc", "image/png");
  const audio = await uploadUnique(prep.src.audio, uniqueUploadName(prep.id, "audio", "wav"), "studio/ugc", "audio/wav");
  const { plan, patched } = planGraph(prep, { imageRef: image.ref, audioRef: audio.ref });

  const stats = await fetchSystemStats();
  const run = await runWorkflow(patched, {
    label: "talking-clip",
    outputNode: prep.manifest.outputNode ?? "26",
    filenamePrefix: prep.filenamePrefix,
    timeoutMs: TIMEOUT_MS,
    clientTag: `studio-ugc-${prep.id}`,
    record: { kind: "talking-clip", label: `Talking clip: ${prep.displayName}`, subject: { type: "ugc", id: prep.id }, manifest: prep.manifest },
  });

  const dir = ugcDir(prep.id);
  await writeBufferExclusive(path.join(dir, "clip.mp4"), run.bytes);
  await writeJsonAtomic(path.join(dir, "workflow.api.json"), patched);
  const clip = buildClipRecord(prep, plan, run, { image: image.ref, audio: audio.ref }, stats.system?.comfyui_version ?? "unknown");
  await writeUgcClip(clip);

  const { actor } = prep.src;
  actor.updatedAt = clip.createdAt;
  actor.productionHistory.push({ at: clip.createdAt, event: "talking_clip_generated", detail: `${clip.id} ${run.promptId}${clip.experimental ? " (experimental)" : ""}` });
  await writeActor(actor); // approval unchanged

  // Technical validation is automatic; production approval never is.
  return runTechnicalValidationSafe(clip.id);
  } finally { releaseGpuJob(); }
}

function buildClipRecord(prep: PreparedClip, plan: LipSyncPlan, run: WorkflowRun, uploads: { image: string; audio: string }, comfyui: string): UgcClip {
  const { src, manifest, gate } = prep;
  const now = new Date().toISOString();
  const clipSha = sha256(run.bytes);
  const meta = run.output.metadata as { width?: number; height?: number; duration?: number; frame_count?: number } | undefined;
  return {
    schema: "studio.ugc-clip.v2",
    id: prep.id,
    displayName: prep.displayName,
    actorId: src.actor.id,
    voiceId: src.voice.id,
    takeFile: src.takeFile,
    videoFile: "clip.mp4",
    posterFile: null,
    prompt: prep.prompt,
    negative: prep.negative,
    seed: prep.seed,
    engineId: prep.engine.id,
    recipeId: manifest.id,
    recipeFingerprint: manifest.fingerprint,
    promptId: run.promptId,
    width: meta?.width ?? plan.expected.width,
    height: meta?.height ?? plan.expected.height,
    durationS: meta?.duration ?? plan.expected.trimS,
    fps: plan.expected.fps,
    frameCount: meta?.frame_count ?? plan.expected.frames,
    elapsedMs: run.elapsedMs,
    createdAt: now,
    updatedAt: now,
    approval: { status: "pending_review", by: null, at: null },
    quality: initialQuality(),
    repro: {
      ...plan.repro,
      expected: plan.expected,
      recipeVersion: manifest.version,
      benchmark: prep.benchmark ? { id: prep.benchmark.id, version: prep.benchmark.version } : null,
      comfyui,
      conditioning: { source: src.scene ? "scene" : "masterPortrait", file: src.portraitName, sceneVersion: src.scene?.version ?? null },
      takeText: src.takeText,
      voice: { id: src.voice.id, engine: src.voice.engine, characteristics: src.voice.characteristics, takeSource: src.take.source ?? null },
      unapprovedInputs: gate.unapproved,
      sha256: { ...src.sha256, clip: clipSha },
      uploads,
      comfyOutput: { filename: run.output.filename, subfolder: run.output.subfolder, metadata: run.output.metadata ?? null },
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
}
