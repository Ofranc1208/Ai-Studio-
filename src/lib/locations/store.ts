import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { managedLibraryRoot } from "@/lib/storage/roots";
import { assertSafeId, resolveUnder } from "@/lib/storage/paths";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { LOCATION_ANGLES, LocationProfileSchema, type LocationProfile, type UpdateLocation } from "./schema";

export function locationsRoot(): string {
  return path.join(managedLibraryRoot(), "scenes-bg");
}
export function locationDir(id: string): string {
  return resolveUnder(locationsRoot(), assertSafeId(id));
}
/** A file inside the location's cinematic plate folder (file name only). */
export function plateFile(id: string, file: string): string {
  return resolveUnder(path.join(locationDir(id), "cinematic"), file);
}

export type Plate = { angle: string; file: string; version: number; status: string };
export type Location = { profile: LocationProfile; plates: Plate[]; /** v1 plain plates kept for reference (never shown as current). */ superseded: boolean };

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

const titleCase = (id: string) => id.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");

/** Latest version of each angle in cinematic/, in a fixed angle order. */
async function platesOf(id: string): Promise<Plate[]> {
  const dir = path.join(locationDir(id), "cinematic");
  let names: string[] = [];
  try {
    names = await readdir(dir);
  } catch {
    return [];
  }
  const best = new Map<string, { version: number; file: string }>();
  for (const n of names) {
    const m = new RegExp(`^${id}_([a-z0-9_]+)_v(\\d+)\\.png$`).exec(n);
    if (!m) continue;
    const version = Number(m[2]);
    if (version > (best.get(m[1]!)?.version ?? 0)) best.set(m[1]!, { version, file: n });
  }
  const plates: Plate[] = [];
  for (const angle of LOCATION_ANGLES) {
    const b = best.get(angle);
    if (!b) continue;
    const side = await readJson<{ approval?: { status?: string } }>(path.join(dir, b.file.replace(/\.png$/, ".json")));
    const status = side?.approval?.status ?? "pending_review";
    // A rejected plate (QA found it unusable) stays on disk but is not offered; older versions are never shown as current.
    if (status === "rejected") continue;
    plates.push({ angle, file: b.file, version: b.version, status });
  }
  return plates;
}

export async function readLocation(id: string): Promise<Location> {
  const raw = await readJson<unknown>(path.join(locationDir(id), "location.json"));
  const profile = LocationProfileSchema.parse({ ...(typeof raw === "object" && raw ? raw : {}), id, displayName: (raw as { displayName?: string } | null)?.displayName ?? titleCase(id) });
  return { profile, plates: await platesOf(id), superseded: false };
}

/** Locations that have at least one cinematic plate, sorted by name. */
export async function listLocations(): Promise<Location[]> {
  let ids: string[] = [];
  try {
    ids = (await readdir(locationsRoot(), { withFileTypes: true })).filter((e) => e.isDirectory() && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.name)).map((e) => e.name);
  } catch {
    return [];
  }
  const all = await Promise.all(ids.map((id) => readLocation(id).catch(() => null)));
  return all.filter((l): l is Location => Boolean(l && l.plates.length)).sort((a, b) => a.profile.displayName.localeCompare(b.profile.displayName));
}

/** Edit the profile text and the user's add-on elements. Plates and approvals are untouched. */
export async function updateLocation(id: string, patch: UpdateLocation, at = new Date().toISOString()): Promise<Location> {
  const cur = await readLocation(id);
  const profile = LocationProfileSchema.parse({ ...cur.profile, ...patch, id, elements: { ...cur.profile.elements, ...(patch.elements ?? {}) }, updatedAt: at });
  await writeJsonAtomic(path.join(locationDir(id), "location.json"), profile);
  return { ...cur, profile };
}
