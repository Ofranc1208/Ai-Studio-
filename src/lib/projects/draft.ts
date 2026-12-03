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
import { makeTextCards, phoneShotsToUi } from "./cards";
import { makeCaptions, speechTiming } from "./captions";
import { readBrandProfile } from "@/lib/brands/store";
import { polishScript } from "./polish";
import { checkClipsForText, ocrAvailable } from "./text-check";
import { qaStills, type StillQa } from "./still-check";
import { asrAvailable } from "@/lib/voices/asr";
import { generateShot } from "./generate";
import { fitCutsToClips, fitStillLengths, varyBrollStaging, varyTalkingFraming, refitTalkingCuts, splitScript, splitTalkingShots, voiceFirstCuts, voiceGaps } from "./dialogue";
import { paceProject } from "./pacing";
import { makeVoiceTakes } from "./voice-takes";
import { renderProject } from "@/lib/editor/render";
import { buildEdl } from "@/lib/editor/edl";
import { probeMedia } from "@/lib/editor/media";
import { cancelStoryboard, startStoryboard, storyboardJob, storyboardSettled } from "./storyboard";
import { suggestCast, suggestLocations, type SuggestResult } from "./suggest";
import { readProject, writeProject } from "./store";
import { writeStory } from "./write-story";

export const DRAFT_STEPS = ["cast", "scenes", "story", "pacing", "stills", "voices", "clips", "preview"] as const;
export type DraftStepId = (typeof DRAFT_STEPS)[number];
export type DraftStepStatus = "queued" | "running" | "done" | "skipped" | "waiting" | "failed" | "cancelled";
export type DraftStep = { id: DraftStepId; label: string; status: DraftStepStatus; detail: string };
export type DraftJob = { projectId: string; startedAt: string; finishedAt: string | null; cancel: boolean; steps: DraftStep[]; suggestions: { cast?: SuggestResult; scenes?: SuggestResult } };

const LABELS: Record<DraftStepId, string> = { cast: "Pick the cast", scenes: "Pick the scenes", story: "Write the story", pacing: "Short lines, 3 s cuts", stills: "Make the stills and cards", voices: "Make the voices", clips: "Make the talking clips", preview: "Preview video" };

export type DraftDeps = {
  suggestCast: typeof suggestCast;
  suggestLocations: typeof suggestLocations;
  writeStory: typeof writeStory;
  polishScript: (id: string) => Promise<{ changed: number } | null>;
  startStoryboard: typeof startStoryboard;
  startClips: typeof startClips;
  makeVoiceTakes: typeof makeVoiceTakes;
  makeTextCards: typeof makeTextCards;
  renderPreview: (id: string) => Promise<unknown>;
  /** OCR clip check (null = not installed). */
  checkText?: ((id: string) => Promise<{ clean: string[]; withText: { shotId: string; text: string[] }[] }>) | null;
  /** Still QA (OCR + right-object check) with up to two remakes (null = off). */
  checkStills?: ((id: string, o: { cancelled: () => boolean; onProgress: (m: string) => void }) => Promise<StillQa>) | null;
};
const DEFAULT_DEPS: DraftDeps = { suggestCast, suggestLocations, writeStory, polishScript: (id) => polishScript(id), startStoryboard, startClips, makeVoiceTakes, makeTextCards, renderPreview: (id) => renderDraftPreview(id), checkText: (id) => (ocrAvailable() ? checkClipsForText(id) : Promise.resolve({ clean: [], withText: [] })), checkStills: (id, o) => qaStills(id, { ...o, remake: (shotId) => generateShot(id, shotId, { step: "keyframe", dryRun: false, experimental: false }) }) };

/** The Draft preview on its own: cuts at speech pauses, fit to clips, captions, preview render. */
export async function renderDraftPreview(id: string) {
  await cutAtPauses(id).catch(() => null);
  await fitToClips(id);
  await makeCaptions(id).catch(() => null);
  return renderProject(id, { preview: true });
}

type Store = { jobs: Map<string, DraftJob>; active: string | null; done: Promise<void> | null };
const g = globalThis as unknown as { __studioDraft?: Store };
const store: Store = (g.__studioDraft ??= { jobs: new Map(), active: null, done: null });

/** Talking shots whose cuts no longer match the take get re-cut; silence between short talking shots becomes a voice-first edit (B-roll as cutaways). */
async function refitCuts(projectId: string): Promise<void> {
  const p = await readProject(projectId);
  const stale = p.shots.filter((s) => {
    if (s.technique !== "talking" || !p.edit.cuts.length) return false;
    const end = Math.max(0, ...p.edit.cuts.filter((c) => c.shotId === s.id).map((c) => c.inS + c.durationS));
    return end > s.durationS + 0.05 || end < s.durationS - p.format.maxCutS - 0.05;
  }).map((s) => s.id);
  const voiced = p.shots.filter((s) => s.technique === "talking").every((s) => s.audio);
  const next = voiced && (stale.length || voiceGaps(p) > 0.3) ? voiceFirstCuts(p) : stale.length ? paceProject(refitTalkingCuts(p, stale)).project : p;
  const fitted = fitStillLengths(next);
  if (fitted !== p) await writeProject(fitted);
}

/** Re-cut the voice-first edit so talking/cutaway switches land on speech pauses (local recognizer word gaps). */
async function cutAtPauses(projectId: string): Promise<void> {
  const p = await readProject(projectId);
  const talking = p.shots.filter((s) => s.technique === "talking");
  if (!talking.length || !talking.every((s) => s.audio) || !p.edit.cuts.length || !asrAvailable()) return;
  const brand = p.brandId ? await readBrandProfile(p.brandId).catch(() => null) : null;
  const { pauses, spans } = await speechTiming(p, undefined, brand?.name ?? "");
  await writeProject(fitStillLengths(voiceFirstCuts(p, pauses, spans)));
}

/** Measure each talking clip and trim cuts that would read past its end. */
async function fitToClips(projectId: string): Promise<void> {
  const p = await readProject(projectId);
  const edl = await buildEdl(p);
  const lengths: Record<string, number> = {};
  for (const c of edl.cuts) {
    if (c.isImage || c.technique !== "talking" || lengths[c.shotId] !== undefined) continue;
    const info = await probeMedia(c.path);
    const L = info.video?.durationS ?? info.durationS;
    if (L) lengths[c.shotId] = L;
  }
  const fitted = fitCutsToClips(p, lengths);
  if (fitted !== p) await writeProject(fitted);
}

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
  const stillQa = async (): Promise<string> => {
    if (!deps.checkStills || job.cancel) return "";
    try {
      const q = await deps.checkStills(projectId, { cancelled: () => job.cancel, onProgress: (m) => set("stills", "running", `Still check: ${m}`) });
      if (!q.passed.length && !q.failed.length) return "";
      return ` Still check (text + right object): ${q.passed.length} passed${q.remade.length ? `, ${plural(q.remade.length, "remake")}` : ""}${q.failed.length ? `; ${q.failed.length} still failing (${q.failed.map((f) => `${f.shotId}: ${f.why}`).join("; ")})` : ""}.`;
    } catch (e) {
      return ` Still check skipped: ${e instanceof Error ? e.message : String(e)}.`;
    }
  };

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
          const pol = await deps.polishScript(projectId).catch(() => null);
          const after = await readProject(projectId);
          const score = r.draft.rounds.at(-1)?.scores?.total;
          set(id, "done", `${plural(after.script.lines.length, "line")}, ${plural(after.shots.length, "shot")}${score !== undefined ? `, writer score ${score}/100` : ""}${pol?.changed ? `; ${plural(pol.changed, "line")} polished for natural speech` : ""}.`);
        } else if (id === "pacing") {
          const a = splitScript(p);
          const b = splitTalkingShots(a.project);
          const ph = phoneShotsToUi(b.project);
          const st = varyBrollStaging(ph.project);
          const f = varyTalkingFraming(st.project);
          const r = paceProject(f.project);
          const notes = [...(a.changed ? [`${plural(a.project.script.lines.length, "short spoken line")}`] : []), ...b.changed, ...(f.changed.length ? [`${plural(f.changed.length, "talking shot")} ${f.changed.length === 1 ? "gets" : "get"} a new camera angle`] : []), ...(st.changed.length ? [`${plural(st.changed.length, "product shot")} ${st.changed.length === 1 ? "gets its" : "get their"} own staging`] : []), ...(ph.changed.length ? [`${plural(ph.changed.length, "phone shot")} ${ph.changed.length === 1 ? "gets" : "get"} a designed price-comparison screen`] : []), ...(r.changed.length ? [`${plural(r.changed.length, "long cut")} fixed`] : [])];
          if (notes.length || r.project !== p) await writeProject({ ...r.project, history: [...r.project.history, { at: new Date().toISOString(), event: "paced", detail: notes.join("; ") || "talking lengths from the lines" }] });
          set(id, "done", notes.length ? `${notes.join("; ")}. Every cut is 3 s or less.` : "Lines are short and every cut is 3 s or less.");
        } else if (id === "stills") {
          let sb;
          try {
            sb = await deps.startStoryboard(projectId);
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            if (!/Nothing to generate/i.test(msg)) throw e;
            const c = await deps.makeTextCards(projectId);
            const q = await stillQa();
            set(id, c.made.length || q ? "done" : "skipped", `Every photo shot already has a still.${c.made.length ? ` Made ${plural(c.made.length, "text card")}.` : ""}${c.skipped.length ? ` No card for ${c.skipped.join(", ")}.` : ""}${q}`);
            continue;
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
          const cards = await deps.makeTextCards(projectId);
          const q = await stillQa();
          set(id, bad.length && !ok ? "failed" : "done", `${ok} of ${sb.items.length} stills made${bad.length ? `; ${bad.length} failed (${bad[0]!.error ?? "error"})` : ""}${cards.made.length ? `, plus ${plural(cards.made.length, "text card")}` : ""}.${q} Review and approve the stills on the Storyboard.`);
        } else if (id === "voices") {
          const r = await deps.makeVoiceTakes(projectId, { cancelled: () => job.cancel, onProgress: (d, t) => set(id, "running", `${d} of ${t} takes`) });
          await refitCuts(projectId);
          if (!r.length) { set(id, "skipped", "Every talking shot already has an approved voice take."); continue; }
          const ok = r.filter((x) => x.approved).length;
          const errs = r.filter((x) => x.error);
          const via = [...new Set(r.map((x) => x.via).filter(Boolean))].join(" + ");
          const status = errs.length === r.length ? "failed" : ok === r.length ? "done" : "waiting";
          set(id, job.cancel ? "cancelled" : status, `${ok} of ${r.length} takes auto-approved${via ? ` (${via === "local" ? "free local voice on the RTX" : via})` : ""}.${ok < r.length - errs.length ? ` ${r.length - errs.length - ok} need your listen on the shot page.` : ""}${errs.length ? ` Errors: ${errs.map((x) => `${x.shotId}: ${x.error}`).join("; ")}` : ""}`);
          if (status === "failed") throw new StudioError("validation", `No voice takes: ${errs[0]!.error}`);
        } else if (id === "preview") {
          const clipsStep = step("clips");
          if (clipsStep.status !== "done" && clipsStep.status !== "skipped") { set(id, "waiting", "Waiting for the talking clips."); continue; }
          try {
            await deps.renderPreview(projectId);
            set(id, "done", "Preview rendered. Open Render to watch it.");
          } catch (e) {
            set(id, "waiting", `Preview not possible yet: ${e instanceof Error ? e.message : String(e)}`);
          }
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
          const failed = cj.items.filter((x) => x.status === "failed");
          let qa = "";
          if (deps.checkText && ok && !job.cancel) {
            try {
              set(id, "running", "Checking the clips for painted text…");
              let t = await deps.checkText(projectId);
              if (t.withText.length) {
                set(id, "running", `Remaking ${plural(t.withText.length, "clip")} with painted text…`);
                const again = await deps.startClips(projectId, { selected: t.withText.map((w) => w.shotId) });
                while (!again.finishedAt) await new Promise((r) => setTimeout(r, 1000));
                await clipQueueSettled();
                t = await deps.checkText(projectId);
              }
              qa = ` Text check (OCR): ${t.clean.length} clean${t.withText.length ? `, ${t.withText.length} still show text and are marked rejected (${t.withText.map((w) => w.shotId).join(", ")})` : ""}.`;
            } catch (e) {
              qa = ` Text check skipped: ${e instanceof Error ? e.message : String(e)}.`;
            }
          }
          set(id, job.cancel ? "cancelled" : ok ? "done" : "failed", `${ok} of ${cj.items.length} talking clips made${failed.length ? `; ${failed.length} failed (${failed[0]!.error ?? "error"})` : ""}.${qa} Review them in Production.`);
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
