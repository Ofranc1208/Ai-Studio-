/**
 * Editing the contract's scene-level parts (story scenes, wardrobe items) and reading the resolved
 * plan. Shot-level contract fields are edited with the shot (projects/edit-shot.ts). Validation
 * fails closed: a scene may only name the project's own locations, cast, wardrobe and props.
 */
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";
import type { Project } from "@/lib/projects/schema";
import { readProject, writeProject } from "@/lib/projects/store";
import { castOf } from "@/lib/projects/cast";
import { contractRevision, StorySceneSchema, WardrobeItemSchema } from "./contract";
import { loadFacts } from "./plan";
import { resolvePlan, type ResolvedShot } from "./resolve";

export const PlanPatchSchema = z.object({ storyScenes: z.array(StorySceneSchema).max(40), wardrobes: z.array(WardrobeItemSchema).max(40) }).partial().strict();

/** Problems that make a scene list invalid (each blocks the save). */
export function planIssues(p: Pick<Project, "storyScenes" | "locations" | "continuity" | "shots" | "cast">): string[] {
  const out: string[] = [];
  const ids = p.storyScenes.map((x) => x.id);
  for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) out.push(`Duplicate scene id ${id}.`);
  const cast = new Set([...castOf(p).map((c) => c.actorId), ...p.shots.flatMap((s) => [s.refs.characterId, ...s.refs.with]).filter(Boolean)]);
  for (const s of p.storyScenes) {
    if (s.locationId && !p.locations.some((l) => l.locationId === s.locationId)) out.push(`Scene ${s.id}: location ${s.locationId} is not one of this project's locations.`);
    for (const c of s.cast) {
      if (!cast.has(c.actorId)) out.push(`Scene ${s.id}: ${c.actorId} is not in this project's cast.`);
      if (c.wardrobeId && !p.continuity.wardrobes.some((w) => w.id === c.wardrobeId)) out.push(`Scene ${s.id}: wardrobe ${c.wardrobeId} is not in the plan.`);
    }
    for (const id of s.props) if (!p.continuity.props.some((x) => x.id === id)) out.push(`Scene ${s.id}: unknown prop ${id}.`);
    if (s.masterShotId) {
      const m = p.shots.find((x) => x.id === s.masterShotId);
      if (!m) out.push(`Scene ${s.id}: master shot ${s.masterShotId} does not exist.`);
      else if (m.sceneId !== s.id) out.push(`Scene ${s.id}: master shot ${m.id} belongs to ${m.sceneId ?? "no scene"}.`);
    }
  }
  for (const sh of p.shots) if (sh.sceneId && !ids.includes(sh.sceneId)) out.push(`Shot ${sh.id} names scene ${sh.sceneId}, which is not in the plan.`);
  return out;
}

export async function patchPlan(projectId: string, raw: unknown, at = new Date().toISOString()): Promise<Project> {
  const patch = PlanPatchSchema.parse(raw);
  const p = await readProject(projectId);
  const next: Project = { ...p, storyScenes: patch.storyScenes ?? p.storyScenes, continuity: { ...p.continuity, wardrobes: patch.wardrobes ?? p.continuity.wardrobes } };
  // a designated master shot takes the scene-master role (it is left out of the default edit)
  const masters = new Set(next.storyScenes.map((x) => x.masterShotId).filter(Boolean));
  const prevLoc = new Map(p.storyScenes.map((s) => [s.id, s.locationId]));
  next.shots = next.shots.map((s) => {
    let shot = masters.has(s.id) && s.role !== "scene-master" ? { ...s, role: "scene-master" as const } : s;
    const scene = shot.sceneId ? next.storyScenes.find((x) => x.id === shot.sceneId) : undefined;
    const oldLoc = shot.sceneId ? prevLoc.get(shot.sceneId) : undefined;
    // A shot that was following its scene's location follows the new one. A shot that named a different set keeps that choice.
    if (scene?.locationId && scene.locationId !== oldLoc && (!shot.lock.setId || shot.lock.setId === oldLoc)) shot = { ...shot, lock: { ...shot.lock, setId: scene.locationId } };
    return shot;
  });
  const issues = planIssues(next);
  if (issues.length) throw new StudioError("validation", issues.join(" "));
  return writeProject({ ...next, history: [...p.history, { at, event: "plan_edited", detail: Object.keys(patch).join(",") }], updatedAt: at });
}

export type PlanView = { contract: string; scenes: Project["storyScenes"]; wardrobes: Project["continuity"]["wardrobes"]; shots: ResolvedShot[]; issues: string[] };

/** The resolved plan for the plan view and the inspector. */
export async function planView(projectId: string): Promise<PlanView> {
  const p = await readProject(projectId);
  const shots = resolvePlan(p, await loadFacts(p));
  return { contract: contractRevision(p), scenes: p.storyScenes, wardrobes: p.continuity.wardrobes, shots, issues: [...planIssues(p), ...shots.flatMap((s) => s.issues.map((x) => `${s.shotId}: ${x}`))] };
}
