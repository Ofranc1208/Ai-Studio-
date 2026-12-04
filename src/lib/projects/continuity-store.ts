/** Saving the project's continuity defaults (continuity.ts holds the pure rules). */
import { access } from "node:fs/promises";
import path from "node:path";
import { actorDir, readActor } from "@/lib/actors/store";
import { ContinuityPatchSchema, type LockFacts } from "./continuity";
import type { Project } from "./schema";
import { readProject, writeProject } from "./store";

export async function patchContinuity(projectId: string, raw: unknown, at = new Date().toISOString()): Promise<Project> {
  const patch = ContinuityPatchSchema.parse(raw);
  const p = await readProject(projectId);
  const continuity = { ...p.continuity, ...patch };
  return writeProject({ ...p, continuity, history: [...p.history, { at, event: "continuity_edited", detail: Object.keys(patch).join(",") }], updatedAt: at });
}

/** What the lock validation needs to know about an actor (Actors library). */
export async function actorFacts(ids: (string | null)[]): Promise<LockFacts> {
  const known = new Map<string, { exists: boolean; portrait: boolean; approved: boolean }>();
  for (const id of ids) {
    if (!id || known.has(id)) continue;
    const a = await readActor(id).catch(() => null);
    const file = a?.references.masterPortrait ?? null;
    const portrait = file ? await access(path.join(actorDir(id), file)).then(() => true, () => false) : false;
    known.set(id, { exists: Boolean(a), portrait, approved: a?.approval.status === "approved" });
  }
  return { actor: (id) => known.get(id) ?? { exists: false, portrait: false, approved: false } };
}

