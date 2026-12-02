import { access } from "node:fs/promises";
import { fetchObjectInfo, fetchQueue, fetchSystemStats, resolveComfyBaseUrl } from "@/lib/comfy/client";
import { StudioError } from "@/lib/comfy/errors";
import { MODEL_REGISTRY, modelFilePath, type ModelRecord } from "@/lib/models/registry";
import { ensureActorsRoot, listActors } from "@/lib/actors/store";
import { loadRecipe } from "@/lib/recipes/load";
import { assertFingerprint, assertNoPartnerNodes } from "@/lib/recipes/validate";
import { historyStats } from "@/lib/history/preserve";
import {
  actorsRoot,
  libraryRoot,
  managedLibraryRoot,
  pathTable,
  type PathEntry,
} from "@/lib/storage/roots";

export type HealthReport = {
  checkedAt: string;
  comfy: {
    reachable: boolean;
    baseUrl: string;
    version: string | null;
    frontend: string | null;
    python: string | null;
    pytorch: string | null;
    gpu: string | null;
    vramFreeBytes: number | null;
    vramTotalBytes: number | null;
    ramFreeBytes: number | null;
    ramTotalBytes: number | null;
    queueRunning: number;
    queuePending: number;
    error?: string;
  };
  models: Array<ModelRecord & { filesPresent: { relativePath: string; present: boolean }[] }>;
  recipe: { id: string; fingerprintOk: boolean; partnerNodes: boolean; error?: string } | null;
  storage: {
    libraryRoot: string;
    managedLibraryRoot: string;
    actorsRoot: string;
    actors: number;
    available: boolean;
    error?: string;
    paths: Array<PathEntry & { exists: boolean }>;
    history: { root: string; available: boolean; jobs: number; error?: string };
  };
  openai: { enabled: boolean };
};

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function inspectHealth(): Promise<HealthReport> {
  const checkedAt = new Date().toISOString();
  const baseUrl = resolveComfyBaseUrl();
  const openaiEnabled = process.env.STUDIO_OPENAI_ENABLED === "true" && Boolean(process.env.OPENAI_API_KEY);

  const models = [];
  for (const model of MODEL_REGISTRY) {
    const filesPresent = [];
    for (const file of model.files) {
      filesPresent.push({ relativePath: file.relativePath, present: await fileExists(modelFilePath(file.relativePath)) });
    }
    models.push({ ...model, filesPresent });
  }

  let recipe: HealthReport["recipe"] = null;
  try {
    const loaded = loadRecipe("z-image-turbo-portrait");
    assertNoPartnerNodes(loaded.workflow);
    assertFingerprint(loaded.workflow, loaded.manifest);
    recipe = { id: loaded.manifest.id, fingerprintOk: true, partnerNodes: false };
  } catch (error) {
    recipe = {
      id: "z-image-turbo-portrait",
      fingerprintOk: false,
      partnerNodes: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }

  const actors = await ensureActorsRoot();
  let actorCount = 0;
  if (actors.ok) {
    actorCount = (await listActors()).length;
  }

  const paths = [];
  for (const entry of pathTable()) {
    paths.push({ ...entry, exists: await fileExists(entry.path) });
  }
  const history = await historyStats();

  const comfy: HealthReport["comfy"] = {
    reachable: false,
    baseUrl,
    version: null,
    frontend: null,
    python: null,
    pytorch: null,
    gpu: null,
    vramFreeBytes: null,
    vramTotalBytes: null,
    ramFreeBytes: null,
    ramTotalBytes: null,
    queueRunning: 0,
    queuePending: 0,
  };

  try {
    const stats = await fetchSystemStats();
    const queue = await fetchQueue();
    comfy.reachable = true;
    comfy.version = stats.system?.comfyui_version ?? null;
    comfy.frontend = stats.system?.required_frontend_version ?? null;
    comfy.python = stats.system?.python_version ?? null;
    comfy.pytorch = stats.system?.pytorch_version ?? null;
    comfy.gpu = stats.devices?.[0]?.name ?? null;
    comfy.vramFreeBytes = stats.devices?.[0]?.vram_free ?? null;
    comfy.vramTotalBytes = stats.devices?.[0]?.vram_total ?? null;
    comfy.ramFreeBytes = stats.system?.ram_free ?? null;
    comfy.ramTotalBytes = stats.system?.ram_total ?? null;
    comfy.queueRunning = queue.queue_running.length;
    comfy.queuePending = queue.queue_pending.length;
    if (recipe && recipe.fingerprintOk) {
      const loaded = loadRecipe("z-image-turbo-portrait");
      const info = await fetchObjectInfo();
      const missing = loaded.manifest.requiredNodes.filter((name) => !(name in info));
      if (missing.length) {
        recipe.error = `Missing nodes: ${missing.join(", ")}`;
      }
    }
  } catch (error) {
    comfy.error = error instanceof StudioError ? error.message : error instanceof Error ? error.message : String(error);
  }

  return {
    checkedAt,
    comfy,
    models,
    recipe,
    storage: {
      libraryRoot: libraryRoot(),
      managedLibraryRoot: managedLibraryRoot(),
      actorsRoot: actorsRoot(),
      actors: actorCount,
      available: actors.ok,
      error: actors.error,
      paths,
      history,
    },
    openai: { enabled: openaiEnabled },
  };
}
