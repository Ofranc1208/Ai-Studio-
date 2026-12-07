/**
 * Pacing rule: no cut on screen longer than this project's format.maxCutS
 * (about 3 s for Shorts, about 6 s for a cinematic short). That is the editorial
 * cut. clipS is the source generation length and may be longer. Still and
 * B-roll shots are clamped; a longer talking clip is kept whole (natural
 * dialogue) and cut into several windows of at most maxCutS with alternating
 * push/pull, so the picture keeps moving while the line plays on.
 */
import type { Cut, Project } from "./schema";
import { effectiveCuts } from "./shots";

export function paceProject(p: Project): { project: Project; changed: string[] } {
  const max = p.format.maxCutS;
  const changed: string[] = [];
  const shots = p.shots.map((s) => {
    if (s.technique === "talking" || s.durationS <= max + 1e-6) return s;
    changed.push(`${s.id} ${s.durationS}s -> ${max}s`);
    return { ...s, durationS: max };
  });
  const withShots = { ...p, shots };
  const before = effectiveCuts(withShots);
  const cuts: Cut[] = [];
  let split = false;
  for (const c of before) {
    const shot = shots.find((s) => s.id === c.shotId);
    const dur = shot && shot.technique !== "talking" ? Math.min(c.durationS, max) : c.durationS;
    if (dur <= max + 1e-6) { cuts.push(dur === c.durationS ? c : { ...c, durationS: dur }); if (dur !== c.durationS) split = true; continue; }
    const n = Math.ceil(dur / max - 1e-6);
    const part = Math.round((dur / n) * 100) / 100;
    for (let k = 0; k < n; k++) {
      const d = k === n - 1 ? Math.round((dur - part * (n - 1)) * 100) / 100 : part;
      cuts.push({ ...c, inS: Math.round((c.inS + part * k) * 100) / 100, durationS: d, zoom: k % 2 === 0 ? [1, 1.06] : [1.06, 1], text: k === 0 ? c.text : "" });
    }
    split = true;
    changed.push(`cut ${c.shotId} ${dur}s -> ${n} cuts`);
  }
  if (!split && !changed.length) return { project: p, changed };
  return { project: { ...withShots, edit: { ...p.edit, cuts: split ? cuts : p.edit.cuts } }, changed };
}
