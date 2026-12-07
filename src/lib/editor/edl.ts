/**
 * Edit decision list from project.json: frame-exact cuts on the project fps
 * grid, the voice bed, and the live approval checks of every input. Port of
 * the promo's edl.py/build.py timing rules (cuts reference windows of longer
 * clips; talking cuts keep their offset so lip sync holds).
 */
import { loadProductionContext } from "@/lib/projects/context";
import { freshnessChecks, shotFreshness } from "@/lib/projects/freshness";
import { resolveRef, resolveShotMedia } from "@/lib/projects/refs";
import type { Project } from "@/lib/projects/schema";
import { effectiveCuts, findShot } from "@/lib/projects/shots";
import type { GateCheck } from "@/lib/quality/approval";

export type EdlCut = {
  index: number;
  shotId: string;
  technique: string;
  path: string;
  sha256: string;
  isImage: boolean;
  inS: number;
  startFrame: number;
  frames: number;
  zoom: [number, number];
  focus: [number, number];
  focusTo: [number, number] | null;
  text: string;
};
export type EdlAudio = { label: string; path: string; sha256: string; startS: number; inS: number; gainDb: number; durationS?: number | null };
export type Edl = {
  fps: number;
  width: number;
  height: number;
  totalFrames: number;
  totalS: number;
  cuts: EdlCut[];
  audio: EdlAudio[];
  checks: GateCheck[];
  pins: Record<string, string>;
};

const cap = (z: number, max: number) => Math.min(Math.max(z, 1), max);

export async function buildEdl(p: Project): Promise<Edl> {
  const { fps, width, height } = p.format;
  const cuts: EdlCut[] = [];
  const checks: GateCheck[] = [];
  const firstCutAt = new Map<string, { t: number; inS: number }>();
  let t = 0;
  const ctx = await loadProductionContext(p);
  const checked = new Set<string>();
  for (const [index, c] of effectiveCuts(p).entries()) {
    const shot = findShot(p, c.shotId);
    const media = await resolveShotMedia(p, shot);
    checks.push(...media.checks);
    if (!checked.has(shot.id)) {
      checked.add(shot.id);
      checks.push(...freshnessChecks(shot.id, await shotFreshness(p, shot, ctx)));
    }
    const startFrame = Math.round(t * fps);
    const frames = Math.round((t + c.durationS) * fps) - startFrame;
    if (!firstCutAt.has(shot.id)) firstCutAt.set(shot.id, { t: startFrame / fps, inS: c.inS });
    cuts.push({ index, shotId: shot.id, technique: shot.technique, path: media.path, sha256: media.sha256, isImage: media.isImage, inS: media.isImage ? 0 : c.inS, startFrame, frames, zoom: [cap(c.zoom[0], p.edit.maxZoom), cap(c.zoom[1], p.edit.maxZoom)], focus: c.focus, focusTo: c.focusTo ?? null, text: c.text });
    t += c.durationS;
  }
  const totalFrames = Math.round(t * fps);
  const placements = p.edit.audio.length
    ? p.edit.audio
    : p.shots.flatMap((s) => {
        const at = firstCutAt.get(s.id);
        if (!s.audio || !at) return [];
        const startS = at.t - at.inS;
        return [{ ref: s.audio, startS: Math.max(0, startS), inS: Math.max(0, -startS), gainDb: 0, durationS: null }];
      });
  const audio: EdlAudio[] = [];
  for (const a of placements) {
    const r = await resolveRef(p.id, a.ref);
    checks.push(...r.checks);
    audio.push({ label: a.ref.id ?? a.ref.file ?? a.ref.kind, path: r.path, sha256: r.sha256, startS: a.startS, inS: a.inS, gainDb: a.gainDb, durationS: a.durationS ?? null });
  }
  const pins = Object.fromEntries([...cuts.map((c) => [`cut${c.index}:${c.shotId}`, c.sha256]), ...audio.map((a, i) => [`audio${i}:${a.label}`, a.sha256])]);
  return { fps, width, height, totalFrames, totalS: totalFrames / fps, cuts, audio, checks, pins };
}
