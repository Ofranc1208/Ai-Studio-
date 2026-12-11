/** Actor portrait generation (Z-Image Turbo recipe). Previous portraits are moved aside, never overwritten. */
import path from "node:path";
import { fetchSystemStats } from "@/lib/comfy/client";
import { runWorkflow } from "@/lib/comfy/jobs";
import { getModel } from "@/lib/models/registry";
import { loadRecipe } from "@/lib/recipes/load";
import { holdGpu } from "@/lib/projects/gpu-lock";
import { assertLicensed, assertModelFiles, assertQueueIdle } from "@/lib/recipes/preflight";
import { patchWorkflow } from "@/lib/recipes/validate";
import { supersedeFile, writeBufferAtomic, writeJsonAtomic } from "@/lib/storage/atomic";
import { actorDir, readActor, writeActor } from "./store";
import type { Actor } from "./schema";

const MODEL_ID = "z-image-turbo";
const RECIPE_ID = "z-image-turbo-portrait";
const TIMEOUT_MS = 8 * 60_000;
const FALLBACK_PROMPT =
  "Photorealistic portrait of an original fictional adult presenter, natural skin, documentary lighting, 9:16, looking at camera, neutral mouth, no logo, no text.";

export async function generateActorPortrait(input: {
  actorId: string;
  prompt?: string;
  seed?: number;
}): Promise<{ actor: Actor; promptId: string; file: string }> {
  assertLicensed(MODEL_ID);
  const model = getModel(MODEL_ID)!;
  await assertModelFiles(model.files.map((f) => f.relativePath));
  const actor = await readActor(input.actorId);
  const { manifest, workflow } = loadRecipe(RECIPE_ID);
  const releaseGpuJob = holdGpu(`portrait ${actor.id}`);
  try {
  await assertQueueIdle();

  const prompt = input.prompt?.trim() || actor.identity.promptIdentity.trim() || FALLBACK_PROMPT;
  const seed = input.seed ?? Math.floor(Math.random() * 2 ** 48);
  const filenamePrefix = `studio/actors/${actor.id}/portrait`;
  const patched = patchWorkflow(workflow, manifest, { prompt, seed, filenamePrefix });

  const stats = await fetchSystemStats();
  const { promptId, bytes } = await runWorkflow(patched, {
    label: "portrait",
    outputNode: manifest.outputNode ?? "9",
    filenamePrefix,
    timeoutMs: TIMEOUT_MS,
    pollMs: 2_000,
    record: { kind: "actor-portrait", label: `Actor portrait: ${actor.displayName}`, subject: { type: "actor", id: actor.id, detail: "master portrait" }, manifest },
  });

  const filename = "master_portrait_pending.png";
  const dest = path.join(actorDir(actor.id), filename);
  const superseded = await supersedeFile(dest);
  await writeBufferAtomic(dest, bytes);

  const now = new Date().toISOString();
  await writeJsonAtomic(`${dest}.json`, {
    schema: "studio.sidecar.v1",
    file: filename,
    created: now,
    recipe: { id: manifest.id, fingerprint: manifest.fingerprint },
    comfyui: { core: stats.system?.comfyui_version ?? "unknown", prompt_id: promptId },
    inputs: { prompt, seed, duration_s: null },
    models: model.files.map((f) => ({ file: f.relativePath })),
    licence_ok_for_business: true,
  });

  actor.references.masterPortrait = filename;
  actor.source = { modelId: model.id, recipeId: manifest.id, prompt, seed, promptId, comfyuiVersion: stats.system?.comfyui_version };
  actor.license = { model: model.family, status: "cleared", notes: model.license.name };
  actor.approval = { status: "pending_review", by: null, at: null };
  actor.updatedAt = now;
  if (superseded) actor.productionHistory.push({ at: now, event: "portrait_superseded", detail: superseded });
  actor.productionHistory.push({ at: now, event: "portrait_generated", detail: promptId });
  const saved = await writeActor(actor);
  return { actor: saved, promptId, file: filename };
  } finally { releaseGpuJob(); }
}
