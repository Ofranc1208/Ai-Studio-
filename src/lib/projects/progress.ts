/**
 * Guided-workflow status for a project: per-shot chips (image, audio, clip,
 * edit-ready) and the five steps Cast → Story → Storyboard → Production →
 * Render with what blocks each. Read-only: it only reads records and their
 * existing approval gates.
 */
import { readScene } from "@/lib/scenes/store";
import { loadProductionContext, type ProductionContext } from "./context";
import { shotFreshness } from "./freshness";
import { claimChecks, scriptChecks } from "./script-review";
import { resolveRef, resolveShotMedia, startImageApproved } from "./refs";
import type { Project, Shot } from "./schema";
import { castOf } from "./cast";
import { orderedShots, selectedTake } from "./shots";

export type ImageState = "missing" | "draft" | "approved";
export type AudioState = "n/a" | "missing" | "draft" | "approved";
export type ClipState = "n/a" | "missing" | "experimental" | "draft" | "approved";

export type ShotStatus = {
  id: string;
  order: number;
  technique: Shot["technique"];
  durationS: number;
  beat: string;
  thumb: string | null;
  image: ImageState;
  audio: AudioState;
  clip: ClipState;
  /** The edit can use this shot in a final render. */
  ready: boolean;
  stale: boolean;
  edited: boolean;
  versions: number;
  canGenerateImage: boolean;
  /** Short reasons this shot is not ready (from the approval gates). */
  blockers: string[];
};

export const STEPS = ["brand", "cast", "scenes", "story", "storyboard", "production", "render"] as const;
export type StepId = (typeof STEPS)[number];
/**
 * Owner-facing step status. A file existing is not completion: "done" means approved by the owner
 * (or, for the render step, a validated final render). Brand, cast and scenes are choices: done once made.
 */
export type StepState = "todo" | "progress" | "review" | "blocked" | "ready" | "done";
export const STEP_STATE_LABEL: Record<StepState, string> = { todo: "Not started", progress: "Generated or in progress", review: "Awaiting review", blocked: "Stale or blocked", ready: "Ready for final production", done: "Approved" };
export type StepStatus = { id: StepId; label: string; state: StepState; summary: string; blockers: string[] };
export type ProjectProgress = { shots: ShotStatus[]; steps: StepStatus[]; next: StepId; thumb: string | null };

export const STEP_LABELS: Record<StepId, string> = { brand: "Brand", cast: "Cast", scenes: "Scenes", story: "Story", storyboard: "Storyboard", production: "Production", render: "Render" };

const needsMotion = (t: Shot["technique"]) => t === "talking" || t === "broll-i2v";

async function thumbOf(p: Project, s: Shot): Promise<string | null> {
  const ref = s.startImage;
  if (!ref) return null;
  if (ref.kind === "file" && ref.file) return `/api/projects/${p.id}/media/${ref.file}`;
  if (ref.kind === "scene" && ref.id) {
    const file = await readScene(ref.id).then((x) => x.image.file).catch(() => null);
    return file ? `/api/scenes/${ref.id}/media/${file}` : null;
  }
  return null;
}

async function gateOk(p: Project, ref: NonNullable<Shot["startImage"]>): Promise<{ ok: boolean; reasons: string[] }> {
  try {
    const r = await resolveRef(p.id, ref);
    const bad = r.checks.filter((c) => !c.ok);
    return { ok: r.checks.length > 0 && bad.length === 0, reasons: bad.map((c) => c.reason ?? c.label) };
  } catch (e) {
    return { ok: false, reasons: [e instanceof Error ? e.message : String(e)] };
  }
}

export async function shotStatus(p: Project, s: Shot, ctx?: ProductionContext): Promise<ShotStatus> {
  const blockers: string[] = [];
  const f = await shotFreshness(p, s, ctx).catch(() => null);
  let image: ImageState = "missing";
  if (s.startImage) image = (await startImageApproved(p, s)) && !f?.imageStale ? "approved" : "draft";
  if (image === "missing") blockers.push("no image");
  else if (f?.imageStale) blockers.push("image made from older inputs");
  else if (image === "draft") blockers.push("image not approved");

  let audio: AudioState = "n/a";
  if (s.technique === "talking") {
    if (!s.audio) audio = "missing";
    else audio = (await gateOk(p, s.audio)).ok ? "approved" : "draft";
    if (audio === "missing") blockers.push("no dialogue audio");
    else if (audio === "draft") blockers.push("voice take not approved");
  }

  let clip: ClipState = "n/a";
  const take = selectedTake(s);
  if (needsMotion(s.technique)) {
    if (!take) clip = "missing";
    else if (take.experimental) clip = "experimental";
    else clip = "draft";
  }
  let ready = false;
  try {
    const r = await resolveShotMedia(p, s);
    ready = r.checks.every((c) => c.ok) && !f?.staleInUse;
  } catch {
    ready = false;
  }
  if (f?.takeStale) blockers.push("clip made from older inputs");
  if (clip === "draft" && ready) clip = "approved";
  if (clip === "missing") blockers.push(s.technique === "talking" ? "no talking clip" : "no motion clip");
  else if (clip === "experimental") blockers.push("experimental clip (preview only)");
  else if (clip === "draft") blockers.push("clip not approved");

  return {
    id: s.id,
    order: s.order,
    technique: s.technique,
    durationS: s.durationS,
    beat: s.beat,
    thumb: await thumbOf(p, s),
    image,
    audio,
    clip,
    ready,
    stale: Boolean(f?.staleInUse),
    edited: Boolean(f?.edited.length),
    versions: s.candidates.length,
    canGenerateImage: Boolean(s.recipe),
    blockers: ready ? [] : [...new Set(blockers)],
  };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Pure: step states from the project and its shot statuses. */
export function stepsFrom(p: Pick<Project, "script" | "shots" | "renders" | "cast"> & Partial<Pick<Project, "brandId" | "locations" | "brief">>, shots: ShotStatus[]): StepStatus[] {
  const n = shots.length;
  const lines = p.script.lines.filter((l) => l.narration.trim()).length;
  const scriptOk = scriptChecks(p).every((c) => c.ok);
  const story: StepStatus = {
    id: "story",
    label: STEP_LABELS.story,
    state: !lines && !n ? "todo" : !lines || !n ? "progress" : scriptOk ? "done" : p.script.approval.status === "rejected" ? "blocked" : "review",
    summary: `${plural(lines, "line")} · ${plural(n, "shot")} · script ${scriptChecks(p).every((c) => c.ok) ? (lines ? "approved" : "—") : (scriptChecks(p)[0]?.reason ?? "").replace(/_/g, " ")}`,
    blockers: [...(lines ? [] : ["Write or paste the script lines"]), ...(n ? [] : ["Add shots (paste from the Director)"]), ...(lines && !scriptOk ? ["Approve the script"] : [])],
  };
  const cast = castOf(p);
  const castStep: StepStatus = {
    id: "cast",
    label: STEP_LABELS.cast,
    state: cast.length ? "done" : "todo",
    summary: cast.length ? plural(cast.length, "actor") : "pick who presents",
    blockers: cast.length ? [] : ["Pick at least one actor"],
  };
  const withImage = shots.filter((s) => s.image !== "missing").length;
  const approved = shots.filter((s) => s.image === "approved").length;
  const staleImages = shots.filter((s) => s.blockers.includes("image made from older inputs")).length;
  const storyboard: StepStatus = {
    id: "storyboard",
    label: STEP_LABELS.storyboard,
    state: !withImage ? "todo" : staleImages ? "blocked" : withImage < n ? "progress" : approved < n ? "review" : "done",
    summary: n ? `${approved}/${n} approved${withImage < n ? ` · ${n - withImage} need an image` : ""}${staleImages ? ` · ${staleImages} stale` : ""}` : "no shots yet",
    blockers: [...(n ? [] : ["Create the storyboard"]), ...(n && withImage < n ? [`${plural(n - withImage, "shot")} without an image`] : []), ...(staleImages ? [`${plural(staleImages, "image")} made from older inputs: regenerate`] : []), ...(n && approved + staleImages < n && withImage === n ? [`${plural(n - approved - staleImages, "image")} awaiting your approval`] : [])],
  };
  const motion = shots.filter((s) => s.clip !== "n/a");
  const motionReady = motion.filter((s) => s.ready).length;
  const exp = motion.filter((s) => s.clip === "experimental").length;
  const noClip = motion.filter((s) => s.clip === "missing").length;
  const audioPending = shots.filter((s) => s.audio === "draft" || s.audio === "missing").length;
  const staleClips = motion.filter((s) => s.blockers.includes("clip made from older inputs")).length;
  const anyMade = motion.some((s) => s.clip !== "missing") || shots.some((s) => s.audio === "draft" || s.audio === "approved");
  const production: StepStatus = {
    id: "production",
    label: STEP_LABELS.production,
    // no motion shots: nothing to produce. Otherwise a clip or voice that exists but is not approved is awaiting review.
    state: !motion.length && !audioPending ? (n ? "done" : "todo") : staleClips ? "blocked" : !anyMade ? "todo" : noClip || shots.some((s) => s.audio === "missing") ? "progress" : motionReady === motion.length && !audioPending ? "done" : "review",
    summary: `${motionReady}/${motion.length} clips ready${exp ? ` · ${exp} experimental` : ""}`,
    blockers: [
      ...(audioPending ? [`${plural(audioPending, "voice take")} not approved or missing`] : []),
      ...(noClip ? [`${plural(noClip, "clip")} not generated`] : []),
      ...(exp ? [`${plural(exp, "experimental clip")} (preview renders only)`] : []),
      ...(staleClips ? [`${plural(staleClips, "clip")} made from older inputs: regenerate`] : []),
    ],
  };
  const last = p.renders.at(-1);
  const finalOk = p.renders.some((r) => !r.preview && r.validation?.ok);
  const notReady = shots.filter((s) => !s.ready).length;
  const renderBlockers = [
      ...(notReady ? [`Final render needs every shot ready: ${plural(notReady, "shot")} not ready`] : []),
      ...(scriptChecks(p).some((c) => !c.ok) ? ["Approve the script (Story step)"] : []),
      ...(p.brief ? claimChecks({ brief: p.brief, shots: p.shots }, shots.map((s) => s.id)).filter((c) => !c.ok).map((c) => `${c.label}: ${c.reason}`) : []),
    ];
  const finalLast = p.renders.filter((r) => !r.preview).at(-1);
  const render: StepStatus = {
    id: "render",
    label: STEP_LABELS.render,
    // a preview never counts as the final: it is "in progress" at most
    state: finalOk ? "done" : n && !renderBlockers.length ? "ready" : last ? "progress" : "todo",
    summary: finalLast ? `final v${finalLast.version}${finalLast.validation ? (finalLast.validation.ok ? " · checks pass" : " · checks fail") : ""}${last && last.preview && last.version > finalLast.version ? ` · newer preview v${last.version}` : ""}` : last ? `preview v${last.version} only (not a final)` : "no renders yet",
    blockers: renderBlockers,
  };
  const brand: StepStatus = {
    id: "brand",
    label: STEP_LABELS.brand,
    state: p.brandId ? "done" : "todo",
    summary: p.brandId ? p.brandId.replace(/-/g, " ") : "pick the brand",
    blockers: p.brandId ? [] : ["Pick a brand"],
  };
  const locs = p.locations ?? [];
  const scenes: StepStatus = {
    id: "scenes",
    label: STEP_LABELS.scenes,
    state: locs.length ? "done" : "todo",
    summary: locs.length ? plural(locs.length, "location") : "pick where it happens",
    blockers: locs.length ? [] : ["Pick 1 to 3 locations"],
  };
  return [brand, castStep, scenes, story, storyboard, production, render];
}

export async function projectProgress(p: Project): Promise<ProjectProgress> {
  const ctx = await loadProductionContext(p);
  const shots = await Promise.all(orderedShots(p).map((s) => shotStatus(p, s, ctx)));
  const steps = stepsFrom(p, shots);
  const next = steps.find((s) => s.state !== "done")?.id ?? "render";
  const thumb = shots.find((s) => s.technique === "talking" && s.thumb)?.thumb ?? shots.find((s) => s.thumb)?.thumb ?? null;
  return { shots, steps, next, thumb };
}
