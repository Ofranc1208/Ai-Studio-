/**
 * Edited fields and stale media for one shot, for the storyboard, the shot pages, the dashboard
 * and the final-render gate. "Stale" means the image or clip in use was made from other inputs
 * than the shot's plan gives now (compiled prompt, negative, recipe, every assigned reference
 * file, start image, audio; production/plan.ts computes it the same way generation did).
 * Stale media does not count as approved anywhere.
 */
import { loadFacts, planClip, planKeyframe } from "@/lib/production/plan";
import type { ResolveFacts } from "@/lib/production/resolve";
import type { GateCheck } from "@/lib/quality/approval";
import { candidateFreshness, editedFields, takeFreshness, type Freshness } from "./baseline";
import { resolveRef } from "./refs";
import type { DirectorField, Project, Shot } from "./schema";

export type ShotFreshness = { edited: DirectorField[]; candidates: Record<string, Freshness>; takes: Record<string, Freshness>; imageStale: boolean; takeStale: boolean; staleInUse: boolean };

async function shaOf(p: Project, ref: Shot["startImage"]): Promise<string | null> {
  if (!ref) return null;
  try {
    return (await resolveRef(p.id, ref)).sha256;
  } catch {
    return null;
  }
}

/** Pass `facts` when checking many shots of one project (they are loaded once). */
export async function shotFreshness(p: Project, s: Shot, facts?: ResolveFacts): Promise<ShotFreshness> {
  const f = facts ?? (await loadFacts(p));
  const [startSha, audioSha, keyframeNow] = await Promise.all([
    shaOf(p, s.startImage),
    shaOf(p, s.audio),
    s.recipe && s.candidates.length ? planKeyframe(p, s, f).then((x) => x.sourceHash, () => null) : Promise.resolve(null),
  ]);
  const candidates = Object.fromEntries(s.candidates.map((c) => [c.takeId, candidateFreshness(s, c, keyframeNow)]));
  let clipNow: string | null = null;
  if (s.takes.length) {
    try {
      clipNow = planClip(p, s, f, startSha, s.technique === "talking" ? audioSha : null).sourceHash;
    } catch {
      clipNow = null;
    }
  }
  const takes = Object.fromEntries(s.takes.map((t) => [t.takeId, takeFreshness(t, clipNow)]));
  // The image in use is the newest candidate when the shot points at its scene; flag it if that one is stale.
  const last = s.candidates[s.candidates.length - 1];
  const imageStale = Boolean(last && s.startImage?.kind === last.kind && s.startImage.id === last.id && candidates[last.takeId] === "stale");
  const takeStale = Boolean(s.selectedTakeId && takes[s.selectedTakeId] === "stale");
  return { edited: editedFields(s), candidates, takes, imageStale, takeStale, staleInUse: imageStale || takeStale };
}

/** Gate checks for the media a shot uses: stale media never counts as approved (its approval was given on other inputs). */
export function freshnessChecks(shotId: string, f: Pick<ShotFreshness, "imageStale" | "takeStale">): GateCheck[] {
  return [
    ...(f.imageStale ? [{ label: `shot ${shotId} image`, ok: false, reason: "stale: made from older inputs (prompt, locks or references changed); regenerate it" }] : []),
    ...(f.takeStale ? [{ label: `shot ${shotId} clip`, ok: false, reason: "stale: made from older inputs (prompt, start image or audio changed); regenerate it" }] : []),
  ];
}
