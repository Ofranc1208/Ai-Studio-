/**
 * Pure project rules: ordering, structural validation, the derived edit and
 * take selection. No I/O.
 */
import { StudioError } from "@/lib/comfy/errors";
import type { AssetRef, Cut, Project, Shot, Take } from "./schema";

export function orderedShots(p: Pick<Project, "shots">): Shot[] {
  return [...p.shots].sort((a, b) => a.order - b.order);
}

export function findShot(p: Pick<Project, "shots">, shotId: string): Shot {
  const shot = p.shots.find((s) => s.id === shotId);
  if (!shot) throw new StudioError("validation", `Unknown shot "${shotId}".`);
  return shot;
}

export function selectedTake(shot: Shot): Take | null {
  return shot.takes.find((t) => t.takeId === shot.selectedTakeId) ?? null;
}

/** The edit: explicit cuts, or one full-length cut per shot in order. */
export function effectiveCuts(p: Pick<Project, "shots" | "edit">): Cut[] {
  if (p.edit.cuts.length) return p.edit.cuts;
  // scene masters establish a scene for later shots; they are not played unless the owner cuts them in
  return orderedShots(p).filter((s) => s.role !== "scene-master").map((s) => ({ shotId: s.id, inS: 0, durationS: s.durationS, zoom: [1, 1], focus: [0.5, 0.5], focusTo: null, text: s.onScreenText }));
}

/** One audio file on the timeline: which shot's voice it is (null for a bed that is no shot's), where it starts, from which second of the file. */
export type VoicePlacement = { shotId: string | null; ref: AssetRef; startS: number; inS: number; gainDb: number; durationS: number | null };

const sameRef = (a: AssetRef, b: AssetRef) => a.kind === b.kind && a.id === b.id && a.file === b.file;
const refKey = (a: AssetRef) => `${a.kind}:${a.id ?? ""}:${a.file ?? ""}`;

/**
 * The one timeline rule for audio, used by the render (EDL) and the captions. Each shot's dialogue
 * starts where its first cut plays, on the frame grid, unless the owner already placed that same
 * recording. Extra edit.audio entries (an ambience bed) are added beside the dialogue. They do not
 * replace it, and the same recording is never placed twice. Generated clip audio is not mixed in
 * by itself: a bed is an explicit placement. Silence is an empty list.
 */
export function voicePlacements(p: Pick<Project, "shots" | "edit" | "format">): VoicePlacement[] {
  const explicit = p.edit.audio.map((a) => ({ shotId: p.shots.find((s) => s.audio && sameRef(s.audio, a.ref))?.id ?? null, ref: a.ref, startS: a.startS, inS: a.inS, gainDb: a.gainDb, durationS: a.durationS ?? null }));
  const covered = new Set(explicit.map((a) => refKey(a.ref)));
  const first = new Map<string, { t: number; inS: number }>();
  let t = 0;
  for (const c of effectiveCuts(p)) {
    if (!first.has(c.shotId)) first.set(c.shotId, { t: Math.round(t * p.format.fps) / p.format.fps, inS: c.inS });
    t += c.durationS;
  }
  const dialogue = p.shots.flatMap((s) => {
    const at = first.get(s.id);
    if (!s.audio || !at || covered.has(refKey(s.audio))) return [];
    const startS = at.t - at.inS;
    return [{ shotId: s.id, ref: s.audio, startS: Math.max(0, startS), inS: Math.max(0, -startS), gainDb: 0, durationS: null as number | null }];
  });
  return [...dialogue, ...explicit];
}

const dupes = (xs: Array<string | number>) => [...new Set(xs.filter((x, i) => xs.indexOf(x) !== i))];

/** errors block saving; warnings are shown on the storyboard (pacing, duration, unknown lines). */
export function projectIssues(p: Project): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const shotIds = new Set(p.shots.map((s) => s.id));
  for (const id of dupes(p.shots.map((s) => s.id))) errors.push(`duplicate shot id ${id}`);
  for (const o of dupes(p.shots.map((s) => s.order))) errors.push(`duplicate shot order ${o}`);
  for (const id of dupes(p.script.lines.map((l) => l.id))) errors.push(`duplicate script line id ${id}`);
  const lineIds = new Set(p.script.lines.map((l) => l.id));
  for (const s of p.shots) {
    for (const l of s.lineIds) if (!lineIds.has(l)) warnings.push(`shot ${s.id}: unknown line ${l}`);
    if (s.selectedTakeId && !s.takes.some((t) => t.takeId === s.selectedTakeId)) errors.push(`shot ${s.id}: selected take ${s.selectedTakeId} does not exist`);
  }
  const cuts = effectiveCuts(p);
  let total = 0;
  for (const [i, c] of cuts.entries()) {
    total += c.durationS;
    const shot = p.shots.find((s) => s.id === c.shotId);
    if (!shotIds.has(c.shotId) || !shot) {
      errors.push(`cut ${i + 1}: unknown shot ${c.shotId}`);
      continue;
    }
    if (c.durationS > p.format.maxCutS + 1e-6) warnings.push(`cut ${i + 1} (${c.shotId}) is ${c.durationS}s; pacing limit is ${p.format.maxCutS}s`);
    if (c.inS + c.durationS > shot.durationS + 1e-6) warnings.push(`cut ${i + 1} (${c.shotId}) runs past the shot's ${shot.durationS}s`);
    if (Math.max(...c.zoom) > p.edit.maxZoom) warnings.push(`cut ${i + 1} zoom ${Math.max(...c.zoom)} exceeds ${p.edit.maxZoom}; it will be capped`);
  }
  if (cuts.length && Math.abs(total - p.format.durationS) > 0.5) warnings.push(`edit runs ${total.toFixed(2)}s; target is ${p.format.durationS}s`);
  return { errors, warnings };
}

/** Pick one take for the edit. Resets the shot approval (it applied to the previous take). */
export function withSelectedTake(p: Project, shotId: string, takeId: string, at: string): Project {
  const shot = findShot(p, shotId);
  if (!shot.takes.some((t) => t.takeId === takeId)) throw new StudioError("validation", `Shot ${shotId} has no take ${takeId}.`);
  return replaceShot(p, { ...shot, selectedTakeId: takeId, approval: { status: "pending_review", by: null, at: null } }, at, `take_selected ${shotId} ${takeId}`);
}

export function replaceShot(p: Project, shot: Shot, at: string, event: string): Project {
  return { ...p, shots: p.shots.map((s) => (s.id === shot.id ? shot : s)), history: [...p.history, { at, event }], updatedAt: at };
}

export function nextTakeId(shot: Shot, prefix: "take" | "cand"): string {
  const list = prefix === "take" ? shot.takes : shot.candidates;
  return `${prefix}-${list.length + 1}`;
}
