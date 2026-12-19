/**
 * "Generate storyboard": a sequential keyframe queue over a project's shots.
 * Each item is the same single-shot keyframe generation as the shot page
 * (generate.ts), so every shot stays independent: a new version is added,
 * older versions are kept, other shots are untouched. Never touches a shot
 * whose image in use is approved. One job at a time across all projects
 * (one GPU). State is in memory; the project.json is the record.
 */
import { claimGpu, releaseGpu } from "./gpu-lock";
import { StudioError } from "@/lib/comfy/errors";
import { coveredShotIds } from "@/lib/platforms/youtube-shorts/production-manager/guard";
import { generateShot } from "./generate";
import { startImageApproved } from "./refs";
import type { Project, Shot } from "./schema";
import { orderedShots } from "./shots";
import { readProject } from "./store";

export type QueueStatus = "queued" | "running" | "done" | "failed" | "cancelled";
export type QueueItem = { shotId: string; status: QueueStatus; error?: string; startedAt?: string; finishedAt?: string };
export type StoryboardJob = { projectId: string; startedAt: string; finishedAt: string | null; cancel: boolean; items: QueueItem[] };
export type StoryboardPlan = { generate: string[]; skipped: { shotId: string; why: string }[] };

type Store = { jobs: Map<string, StoryboardJob>; active: string | null; done: Promise<void> | null };
const g = globalThis as unknown as { __studioStoryboard?: Store };
const store: Store = (g.__studioStoryboard ??= { jobs: new Map(), active: null, done: null });

/** True when the image the shot uses now is approved (scene approval, or the shot approval for a project file). */
const inUseApproved = startImageApproved;

/**
 * Which shots a run would generate. No selection = only shots with no image yet. Scene masters
 * come first; a shot whose scene has a master waits until that master's image is approved, so
 * it is built on the established set instead of inventing its own.
 */
export async function storyboardPlan(p: Project, selected?: string[]): Promise<StoryboardPlan> {
  const want = selected?.length ? new Set(selected) : null;
  const covered = await coveredShotIds(p);
  const plan: StoryboardPlan = { generate: [], skipped: [] };
  const ordered = orderedShots(p);
  const masters = new Set(p.storyScenes.map((x) => x.masterShotId).filter((x): x is string => Boolean(x)));
  for (const s of [...ordered.filter((x) => masters.has(x.id)), ...ordered.filter((x) => !masters.has(x.id))]) {
    if (want && !want.has(s.id)) continue;
    if (covered.has(s.id)) { plan.skipped.push({ shotId: s.id, why: "belongs to an accepted picture" }); continue; }
    if (!s.recipe) { plan.skipped.push({ shotId: s.id, why: s.technique === "graphic" ? "graphic (built from the brand kit, not generated)" : "no image recipe" }); continue; }
    const masterId = p.storyScenes.find((x) => x.id === s.sceneId)?.masterShotId ?? null;
    const master = masterId && masterId !== s.id ? p.shots.find((x) => x.id === masterId) : null;
    if (master && !(await inUseApproved(p, master))) { plan.skipped.push({ shotId: s.id, why: `waits for the scene master ${master.id} to be approved (it establishes the set)` }); continue; }
    if (await inUseApproved(p, s)) { plan.skipped.push({ shotId: s.id, why: "approved image in use (regenerate it from its shot page)" }); continue; }
    if (!want && s.startImage) { plan.skipped.push({ shotId: s.id, why: "has an image (select it to make a new version)" }); continue; }
    plan.generate.push(s.id);
  }
  if (want) for (const id of want) if (!p.shots.some((s) => s.id === id)) throw new StudioError("validation", `Unknown shot ${id}.`);
  return plan;
}

export function storyboardJob(projectId: string): StoryboardJob | null {
  return store.jobs.get(projectId) ?? null;
}

/** Resolves when the current run (if any) has finished. */
export function storyboardSettled(): Promise<void> {
  return store.done ?? Promise.resolve();
}

export function cancelStoryboard(projectId: string): StoryboardJob | null {
  const job = store.jobs.get(projectId);
  if (job && !job.finishedAt) job.cancel = true;
  return job ?? null;
}

/** Start the queue in the background; returns at once. Poll storyboardJob(). */
export async function startStoryboard(projectId: string, selected?: string[], run: typeof generateShot = generateShot): Promise<StoryboardJob> {
  if (store.active) throw new StudioError("validation", `A storyboard run is already going (${store.active}); one GPU job at a time.`);
  const plan = await storyboardPlan(await readProject(projectId), selected);
  if (!plan.generate.length) throw new StudioError("validation", "Nothing to generate: every selected shot is approved, a graphic, or already has an image.");
  const job: StoryboardJob = { projectId, startedAt: new Date().toISOString(), finishedAt: null, cancel: false, items: plan.generate.map((shotId) => ({ shotId, status: "queued" })) };
  claimGpu(`storyboard ${projectId}`);
  store.jobs.set(projectId, job);
  store.active = projectId;
  const done = (async () => {
    for (const item of job.items) {
      if (job.cancel) { item.status = "cancelled"; continue; }
      item.status = "running";
      item.startedAt = new Date().toISOString();
      try {
        await run(projectId, item.shotId, { step: "keyframe" });
        item.status = "done";
      } catch (e) {
        item.status = "failed";
        item.error = e instanceof Error ? e.message : String(e);
      }
      item.finishedAt = new Date().toISOString();
    }
  })().finally(() => {
    job.finishedAt = new Date().toISOString();
    store.active = null;
    releaseGpu(`storyboard ${projectId}`);
  });
  store.done = done;
  return job;
}
