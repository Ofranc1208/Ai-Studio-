import path from "node:path";

/**
 * One configurable root per drive:
 *   STUDIO_APP_ROOT            engineering workspace (source on the desktop; heavy folders in LocalAppData)
 *   STUDIO_LIBRARY_ROOT        D: permanent media library
 *   STUDIO_COMFY_DESKTOP_ROOT  C: ComfyUI Desktop runtime (models, temp input/output)
 *
 * Specific sub-roots can still be overridden, but defaults always derive from those three.
 */

const DEFAULT_APP_ROOT = "C:\\Users\\oscar\\OneDrive\\Desktop\\Projects\\AI-Production-Studio";
const DEFAULT_LIBRARY_ROOT = "D:\\AI-Movie-Studio";
const DEFAULT_COMFY_DESKTOP_ROOT = "C:\\Users\\oscar\\AppData\\Local\\Comfy-Desktop";

function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
}

function normalize(p: string): string {
  return path.resolve(p);
}

/** Older Checkpoint 1 configs pointed STUDIO_LIBRARY_ROOT at ...\_library. */
export function normalizeLibraryRoot(raw: string): string {
  const resolved = path.resolve(raw);
  if (path.basename(resolved).toLowerCase() === "_library") {
    return path.dirname(resolved);
  }
  return resolved;
}

export function appRoot(): string {
  return normalize(env("STUDIO_APP_ROOT") ?? DEFAULT_APP_ROOT);
}

export function libraryRoot(): string {
  return normalizeLibraryRoot(env("STUDIO_LIBRARY_ROOT") ?? DEFAULT_LIBRARY_ROOT);
}

export function comfyDesktopRoot(): string {
  return normalize(env("STUDIO_COMFY_DESKTOP_ROOT") ?? DEFAULT_COMFY_DESKTOP_ROOT);
}

export function managedLibraryRoot(): string {
  return path.join(libraryRoot(), "_library");
}

export function actorsRoot(): string {
  return path.join(managedLibraryRoot(), "actors");
}

export function voicesRoot(): string {
  return path.join(managedLibraryRoot(), "voices");
}

export function productsRoot(): string {
  return path.join(managedLibraryRoot(), "products");
}

export function brandsRoot(): string {
  return path.join(managedLibraryRoot(), "brands");
}

export function projectsRoot(): string {
  return path.join(managedLibraryRoot(), "projects");
}

/** Saved Creative Studio stories (local library; not the AI diagnostic ledger). */
export function storiesRoot(): string {
  return path.join(managedLibraryRoot(), "stories");
}

export function approvedAssetsRoot(): string {
  return path.join(managedLibraryRoot(), "approved");
}

export function ugcRoot(): string {
  return path.join(managedLibraryRoot(), "ugc");
}

export function scenesRoot(): string {
  return path.join(managedLibraryRoot(), "scenes");
}

export function productionsRoot(): string {
  return path.join(managedLibraryRoot(), "productions");
}

export function historyPreservationRoot(): string {
  return env("STUDIO_HISTORY_ROOT") ?? path.join(libraryRoot(), "03_Workflows", "history_live");
}

export function snapshotsRoot(): string {
  return path.join(libraryRoot(), "_snapshots");
}

export function comfyModelsRoot(): string {
  return normalize(env("STUDIO_COMFY_MODELS_ROOT") ?? path.join(comfyDesktopRoot(), "ComfyUI-Shared", "models"));
}

export function comfyOutputRoot(): string {
  return normalize(env("STUDIO_COMFY_OUTPUT_ROOT") ?? path.join(comfyDesktopRoot(), "ComfyUI-Shared", "output"));
}

export function comfyInputRoot(): string {
  return normalize(env("STUDIO_COMFY_INPUT_ROOT") ?? path.join(comfyDesktopRoot(), "ComfyUI-Shared", "input"));
}

export function recipesRoot(): string {
  return path.join(appRoot(), "recipes");
}

export function ttsRuntimeRoot(): string {
  return normalize(env("STUDIO_TTS_RUNTIME_ROOT") ?? path.join(appRoot(), "runtimes", "qwen3-tts"));
}

export type PathRole = "permanent" | "runtime" | "workspace";

export type PathEntry = {
  id: string;
  role: PathRole;
  path: string;
  description: string;
};

export function pathTable(): PathEntry[] {
  return [
    { id: "app", role: "workspace", path: appRoot(), description: "Application source, docs, recipes, Node deps, isolated TTS runtime" },
    { id: "library", role: "permanent", path: libraryRoot(), description: "Single permanent library root (D:)" },
    { id: "managed", role: "permanent", path: managedLibraryRoot(), description: "App-managed libraries (actors, voices, products, brands, projects, ugc, approved assets)" },
    { id: "actors", role: "permanent", path: actorsRoot(), description: "Actor profiles and portraits" },
    { id: "voices", role: "permanent", path: voicesRoot(), description: "Voice profiles and approved/pending speech" },
    { id: "products", role: "permanent", path: productsRoot(), description: "Product references" },
    { id: "brands", role: "permanent", path: brandsRoot(), description: "Brand kits" },
    { id: "projects", role: "permanent", path: projectsRoot(), description: "Production projects" },
    { id: "stories", role: "permanent", path: storiesRoot(), description: "Creative Studio saved stories (JSON per story)" },
    { id: "ugc", role: "permanent", path: ugcRoot(), description: "UGC talking clips pending or approved" },
    { id: "scenes", role: "permanent", path: scenesRoot(), description: "Scene images (one folder per scene, versioned images, QC evidence, approval)" },
    { id: "productions", role: "permanent", path: productionsRoot(), description: "Final productions: edit manifests, renders, final approval" },
    { id: "approved", role: "permanent", path: approvedAssetsRoot(), description: "Approved final media" },
    { id: "history", role: "permanent", path: historyPreservationRoot(), description: "Incremental ComfyUI history exports" },
    { id: "snapshots", role: "permanent", path: snapshotsRoot(), description: "Local source/docs snapshots" },
    { id: "comfyDesktop", role: "runtime", path: comfyDesktopRoot(), description: "ComfyUI Desktop install, shared models, temp input/output" },
    { id: "comfyModels", role: "runtime", path: comfyModelsRoot(), description: "ComfyUI model weights" },
    { id: "comfyOutput", role: "runtime", path: comfyOutputRoot(), description: "Temporary ComfyUI renders (promote copies to D:)" },
    { id: "comfyInput", role: "runtime", path: comfyInputRoot(), description: "Temporary ComfyUI inputs" },
    { id: "recipes", role: "workspace", path: recipesRoot(), description: "Validated workflow recipes" },
    { id: "ttsRuntime", role: "runtime", path: ttsRuntimeRoot(), description: "Isolated Qwen3-TTS venv and model cache (not ComfyUI's env)" },
  ];
}
