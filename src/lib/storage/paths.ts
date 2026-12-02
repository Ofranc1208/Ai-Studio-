import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { actorsRoot as configuredActorsRoot } from "@/lib/storage/roots";

export {
  appRoot,
  approvedAssetsRoot,
  actorsRoot,
  brandsRoot,
  comfyDesktopRoot,
  comfyInputRoot,
  comfyModelsRoot,
  comfyOutputRoot,
  historyPreservationRoot,
  libraryRoot,
  managedLibraryRoot,
  pathTable,
  productsRoot,
  projectsRoot,
  recipesRoot,
  snapshotsRoot,
  ttsRuntimeRoot,
  ugcRoot,
  voicesRoot,
} from "@/lib/storage/roots";

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function assertSafeId(id: string, label = "id"): string {
  if (!ID_RE.test(id)) {
    throw new StudioError("validation", `Invalid ${label} "${id}". Use lowercase letters, numbers and hyphens.`);
  }
  return id;
}

export function resolveUnder(root: string, ...parts: string[]): string {
  const base = path.resolve(root);
  const resolved = path.resolve(base, ...parts);
  const prefix = base.endsWith(path.sep) ? base : base + path.sep;
  if (resolved !== base && !resolved.startsWith(prefix)) {
    throw new StudioError("validation", "Path escapes the allowed storage root.");
  }
  return resolved;
}

/** @deprecated Use actorsRoot() from roots; kept so older imports keep working. */
export function defaultActorsRoot(): string {
  return configuredActorsRoot();
}
