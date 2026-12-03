/** Scenes step: save the project's 1-3 locations (first = main set) in project.json. */
import { StudioError } from "@/lib/comfy/errors";
import { readLocation } from "@/lib/locations/store";
import type { Project } from "./schema";
import { readProject, writeProject } from "./store";

export async function setLocations(projectId: string, items: Array<{ locationId: string; why?: string }>, at = new Date().toISOString()): Promise<Project> {
  if (items.length > 3) throw new StudioError("validation", "Pick at most 3 locations.");
  const seen = new Set<string>();
  const list: Project["locations"] = [];
  for (const it of items) {
    if (seen.has(it.locationId)) continue;
    seen.add(it.locationId);
    const l = await readLocation(it.locationId).catch(() => null);
    if (!l || !l.plates.length) throw new StudioError("validation", `Location ${it.locationId} has no approved angles.`);
    list.push({ locationId: it.locationId, why: (it.why ?? "").slice(0, 400) });
  }
  const p = await readProject(projectId);
  if (JSON.stringify(p.locations) === JSON.stringify(list)) return p;
  return writeProject({ ...p, locations: list, history: [...p.history, { at, event: "locations_set", detail: list.map((x) => x.locationId).join(", ") || "none" }], updatedAt: at });
}

export async function setBrand(projectId: string, brandId: string | null, at = new Date().toISOString()): Promise<Project> {
  const p = await readProject(projectId);
  if (p.brandId === brandId) return p;
  return writeProject({ ...p, brandId, history: [...p.history, { at, event: "brand_set", detail: brandId ?? "none" }], updatedAt: at });
}
