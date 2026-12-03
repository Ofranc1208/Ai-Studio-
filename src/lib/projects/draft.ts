/**
 * "Draft my video": one click from a project with a brand and an idea to a
 * reviewable draft. Runs, in order: Cast (Luna top 3, auto-pick #1), Scenes
 * (Luna top 3), Story (Terra, with brand/cast/location context), Storyboard
 * pacing (every cut <= 3 s), stills through the storyboard queue, then
 * talking clips through the clip queue for shots whose still and voice are
 * approved (fix the still before the video). Steps that are already done are
 * kept, never overwritten. One run at a time; cancellable between and during
 * GPU steps. Every result stays editable in its step page.
 */
import { StudioError } from "@/lib/comfy/errors";
import { castOf, setCast } from "./cast";
import { cancelClips, clipJob, clipPlan, clipQueueSettled, startClips } from "./clip-queue";
import { setLocations } from "./locations";
import { paceProject } from "./pacing";
import { cancelStoryboard, startStoryboard, storyboardJob, storyboardSettled } from "./storyboard";
import { suggestCast, suggestLocations, type SuggestResult } from "./suggest";
import { readProject, writeProject } from "./store";
import { writeStory } from "./write-story";

export const DRAFT_STEPS = ["cast", "scenes", "story", "pacing", "stills", "clips"] as const;
export type DraftStepId = (typeof DRAFT_STEPS)[number];
export type DraftStepStatus = "queued" | "running" | "done" | "skipped" | "waiting" | "failed" | "cancelled";
export type DraftStep = { id: DraftStepId; label: string; status: DraftStepStatus; detail: string };
export type DraftJob = { projectId: string; startedAt: string; finishedAt: string | null; cancel: boolean; steps: DraftStep[]; suggestions: { cast?: SuggestResult; scenes?: SuggestResult } };

const LABELS: Record<DraftStepId, string> = { cast: "Pick the cast", scenes: "Pick the scenes", story: "Write the story", pacing: "Shot list (3 s max per cut)", stills: "Make the stills", clips: "Make the talking clips" };

export type DraftDeps = {
  suggestCast: typeof suggestCast;
  suggestLocations: typeof suggestLocations;
  writeStory: typeof writeStory;
  startStoryboard: typeof startStoryboard;
  startClips: typeof startClips;
};
const DEFAULT_DEPS: DraftDeps = { suggestCast, suggestLocations, writeStory, startStoryboard, startClips };

type Store = { jobs: Map<string, DraftJob>; active: string | null; done: Promise<void> | null };
const g = globalThis as unknown as { __studioDraft?: Store };
const store: Store = (g.__studioDraft ??= { jobs: new Map(), active: null, done: null });

export function draftJob(projectId: string): DraftJob | null {
  return store.jobs.get(projectId) ?? null;
}

export function draftSettled(): Promise<void> {
  return store.done ?? Promise.resolve();
}

/** Stop the run: the step in progress finishes or is cancelled (GPU queues stop after the current item). */
export function cancelDraft(projectId: string): DraftJob | null {
  const job = store.jobs.get(projectId);
  if (!job || job.finishedAt) return job ?? null;
  job.cancel = true;
  if (storyboardJob(projectId) && !storyboardJob(projectId)!.finishedAt) cancelStoryboard(projectId);
  if (clipJob(projectId) && !clipJob(projectId)!.finishedAt) cancelClips(projectId);
  return job;
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Start a draft run in the background; returns at once. Poll draftJob(). */
export async function startDraft(projectId: string, deps: DraftDeps = DEFAULT_DEPS): Promise<DraftJob> {
  if (store.active) throw new StudioError("validation", `A draft is already running (${store.active}). Wait for it or cancel it.`);
  const p0 = await readProject(projectId);
  if (!p0.brandId) throw new StudioError("validation", "Pick a brand first (Brand step).");
  if (p0.brief.topic.trim().length < 3) throw new StudioError("validation", "Describe the video idea first.");
  const job: DraftJob = { projectId, startedAt: new Date().toISOString(), finishedAt: null, cancel: false, steps: DRAFT_STEPS.map((id) => ({ id, label: LABELS[id], status: "queued", detail: "" })), suggestions: {} };
  store.jobs.set(projectId, job);
  store.active = projectId;
  const step = (id: DraftStepId) => job.steps.find((s) => s.id === id)!;
  const set = (id: DraftStepId, status: DraftStepStatus, detail = "") => Object.assign(step(id), { status, detail });

  const run = async () => {
    for (const id of DRAFT_STEPS) {
      if (job.cancel) { set(id, "cancelled", "Stopped before this step."); continue; }
      set(id, "running");
      try {
        const p = await readProject(projectId);
        if (id === "cast") {
          if (castOf(p).length) { set(id, "skipped", `Kept your cast: ${castOf(p).map((c) => c.actorId).join(", ")}.`); continue; }
          const s = await deps.suggestCast(p);
          job.suggestions.cast = s;
          if (!s.picks.length) throw new StudioError("validation", "No approved actors to pick from.");
          await setCast(projectId, [{ actorId: s.picks[0]!.id }]);
          set(id, "done", `Picked ${s.picks[0]!.id} (top of ${s.picks.map((x) => x.id).join(", ")}). ${s.picks[0]!.why}`);
        } else if (id === "scenes") {
          if (p.locations.length) { set(id, "skipped", `Kept your scenes: ${p.locations.map((l) => l.locationId).join(", ")}.`); continue; }
          const s = await deps.suggestLocations(p);
          job.suggestions.scenes = s;
          if (!s.picks.length) throw new StudioError("validation", "No locations with approved angles.");
          await setLocations(projectId, s.picks.map((x) => ({ locationId: x.id, why: x.why })));
          set(id, "done", `Main set ${s.picks[0]!.id}${s.picks.length > 1 ? `, plus ${s.picks.slice(1).map((x) => x.id).join(", ")}` : ""}.`);
        } else if (id === "story") {
          if (p.shots.length && p.script.lines.length) { set(id, "skipped", `Kept your story (${plural(p.script.lines.length, "line")}, ${plural(p.shots.length, "shot")}).`); continue; }
          const r = await deps.writeStory(projectId);
          const after = await readProject(projectId);
          const score = r.draft.rounds.at(-1)?.scores?.total;
          set(id, "done", `${plural(after.script.lines.length, "line")}, ${plural(after.shots.length, "shot")}${score !== undefined ? `, writer score ${score}/100` : ""}.`);
        } else if (id === "pacing") {
          const r = paceProject(p);
          if (r.changed.length) await writeProject({ ...r.project, history: [...r.project.history, { at: new Date().toISOString(), event: "paced", detail: r.changed.join("; ") }] });
          set(id, "done", r.changed.length ? `Fixed ${plural(r.changed.length, "long cut")}.` : "Every cut is 3 s or less.");
        } else if (id === "stills") {
          let sb;
          try {
            sb = await deps.startStoryboard(projectId);
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            if (/Nothing to generate/i.test(msg)) { set(id, "skipped", "Every shot already has a still."); continue; }
            throw e;
          }
          set(id, "running", `0 of ${sb.items.length} stills`);
          while (!sb.finishedAt) {
            await new Promise((r) => setTimeout(r, 1000));
            const done = sb.items.filter((x) => x.status === "done").length;
            set(id, "running", `${done} of ${sb.items.length} stills`);
          }
          await storyboardSettled();
          const ok = sb.items.filter((x) => x.status === "done").length;
          const bad = sb.items.filter((x) => x.status === "failed");
          if (job.cancel) { set(id, "cancelled", `${ok} of ${sb.items.length} stills made before you stopped.`); continue; }
          set(id, bad.length && !ok ? "failed" : "done", `${ok} of ${sb.items.length} stills made${bad.length ? `; ${bad.length} failed (${bad[0]!.error ?? "error"})` : ""}. Review and approve them on the Storyboard.`);
        } else if (id === "clips") {
          const plan = await clipPlan(p);
          const talking = plan.generate.filter((sid) => p.shots.find((s) => s.id === sid)?.technique === "talking");
          if (!talking.length) {
            const waiting = plan.skipped.filter((x) => /not approved|no image|no dialogue/.test(x.why));
            set(id, waiting.length ? "waiting" : "skipped", waiting.length ? `Waiting on you: ${plural(waiting.length, "shot")} need an approved still or voice first (${[...new Set(waiting.map((w) => w.why))].join(", ")}). Fix the still, then run Draft again or use Production.` : "No talking clips to make.");
            continue;
          }
          const cj = await deps.startClips(projectId, { selected: talking });
          while (!cj.finishedAt) {
            await new Promise((r) => setTimeout(r, 1000));
            set(id, "running", `${cj.items.filter((x) => x.status === "done").length} of ${cj.items.length} clips`);
          }
          await clipQueueSettled();
          const ok = cj.items.filter((x) => x.status === "done").length;
          set(id, job.cancel ? "cancelled" : "done", `${ok} of ${cj.items.length} talking clips made. Review them in Production.`);
        }
      } catch (e) {
        set(id, "failed", e instanceof Error ? e.message : String(e));
        // Later steps depend on earlier ones: stop here, everything made so far stays.
        for (const rest of DRAFT_STEPS.slice(DRAFT_STEPS.indexOf(id) + 1)) set(rest, "cancelled", "Not run because an earlier step failed.");
        break;
      }
    }
  };
  const done = run().finally(async () => {
    job.finishedAt = new Date().toISOString();
    store.active = null;
    const p = await readProject(projectId).catch(() => null);
    if (p) await writeProject({ ...p, history: [...p.history, { at: job.finishedAt, event: "draft_run", detail: job.steps.map((s) => `${s.id}:${s.status}`).join(" ") }], updatedAt: job.finishedAt }).catch(() => {});
  });
  store.done = done;
  return job;
}
