/**
 * Production queue: talking clips and B-roll motion, one shot at a time on
 * the GPU, in the background (poll clipJob). Only shots whose inputs are
 * approved are queued, unless the run is explicitly experimental (preview-only
 * takes that can never be approved). Mirrors the storyboard queue.
 */
import { StudioError } from "@/lib/comfy/errors";
import { generateShot } from "./generate";
import { claimGpu, releaseGpu } from "./gpu-lock";
import { shotStatus } from "./progress";
import type { Project } from "./schema";
import { orderedShots } from "./shots";
import type { QueueItem, StoryboardPlan } from "./storyboard";
import { readProject } from "./store";

/** The proven LTX-2.5 A2V talking recipe settings (benchmark B1, seed 42). */
export const PROVEN_TALKING = { benchmarkId: "b1-cp3b-official-two-stage", seed: 42 } as const;

export type ClipJob = { projectId: string; experimental: boolean; startedAt: string; finishedAt: string | null; cancel: boolean; items: QueueItem[] };
export type ClipPlan = StoryboardPlan;

type Store = { jobs: Map<string, ClipJob>; active: string | null; done: Promise<void> | null };
const g = globalThis as unknown as { __studioClipQueue?: Store };
const store: Store = (g.__studioClipQueue ??= { jobs: new Map(), active: null, done: null });

/** Which shots a run would make clips for. No selection = only motion shots without a clip. */
export async function clipPlan(p: Project, opts: { selected?: string[]; experimental?: boolean } = {}): Promise<ClipPlan> {
  const want = opts.selected?.length ? new Set(opts.selected) : null;
  const plan: ClipPlan = { generate: [], skipped: [] };
  for (const s of orderedShots(p)) {
    if (s.technique !== "talking" && s.technique !== "broll-i2v") continue;
    if (want && !want.has(s.id)) continue;
    const st = await shotStatus(p, s);
    if (st.clip === "approved") { plan.skipped.push({ shotId: s.id, why: "approved clip in use" }); continue; }
    if (st.image === "missing") { plan.skipped.push({ shotId: s.id, why: "no image yet" }); continue; }
    if (s.technique === "talking" && st.audio === "missing") { plan.skipped.push({ shotId: s.id, why: "no dialogue audio" }); continue; }
    if (!opts.experimental && st.image !== "approved") { plan.skipped.push({ shotId: s.id, why: "image not approved" }); continue; }
    if (!opts.experimental && s.technique === "talking" && st.audio !== "approved") { plan.skipped.push({ shotId: s.id, why: "voice take not approved" }); continue; }
    if (!want && st.clip !== "missing" && !st.stale) { plan.skipped.push({ shotId: s.id, why: "has a clip (select it to make another take)" }); continue; }
    plan.generate.push(s.id);
  }
  if (want) for (const id of want) if (!p.shots.some((s) => s.id === id)) throw new StudioError("validation", `Unknown shot ${id}.`);
  return plan;
}

export function clipJob(projectId: string): ClipJob | null {
  return store.jobs.get(projectId) ?? null;
}

export function clipQueueSettled(): Promise<void> {
  return store.done ?? Promise.resolve();
}

export function cancelClips(projectId: string): ClipJob | null {
  const job = store.jobs.get(projectId);
  if (job && !job.finishedAt) job.cancel = true;
  return job ?? null;
}

export async function startClips(projectId: string, opts: { selected?: string[]; experimental?: boolean } = {}, run: typeof generateShot = generateShot): Promise<ClipJob> {
  if (store.active) throw new StudioError("validation", `A clip run is already going (${store.active}); one GPU job at a time.`);
  const p = await readProject(projectId);
  const plan = await clipPlan(p, opts);
  if (!plan.generate.length) throw new StudioError("validation", `Nothing to generate: ${plan.skipped.map((x) => `${x.shotId} (${x.why})`).join("; ") || "no talking or B-roll shots"}.`);
  const owner = `clips ${projectId}`;
  claimGpu(owner);
  const experimental = Boolean(opts.experimental);
  const job: ClipJob = { projectId, experimental, startedAt: new Date().toISOString(), finishedAt: null, cancel: false, items: plan.generate.map((shotId) => ({ shotId, status: "queued" })) };
  const technique = new Map(p.shots.map((s) => [s.id, s.technique]));
  store.jobs.set(projectId, job);
  store.active = projectId;
  const done = (async () => {
    for (const item of job.items) {
      if (job.cancel) { item.status = "cancelled"; continue; }
      item.status = "running";
      item.startedAt = new Date().toISOString();
      try {
        await run(projectId, item.shotId, { step: "clip", experimental, ...(technique.get(item.shotId) === "talking" ? PROVEN_TALKING : {}) });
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
    releaseGpu(owner);
  });
  store.done = done;
  return job;
}
