/**
 * Edited fields and stale media for one shot, for the storyboard, the shot pages, the dashboard
 * and the final-render gate. "Stale" means the image or clip in use was made from other inputs
 * than the shot has now (prompt, locks, wardrobe, props, set, camera, MUST lists, references,
 * recipe, start image or audio; sources.ts). Stale media does not count as approved anywhere.
 */
import type { GateCheck } from "@/lib/quality/approval";
import { candidateFreshness, editedFields, takeFreshness, type Freshness } from "./baseline";
import { enginePrompts, loadProductionContext, type ProductionContext } from "./context";
import { resolveRef } from "./refs";
import type { DirectorField, Project, Shot } from "./schema";
import { clipSourceOf, keyframeSourceNow } from "./sources";

export type ShotFreshness = { edited: DirectorField[]; candidates: Record<string, Freshness>; takes: Record<string, Freshness>; imageStale: boolean; takeStale: boolean; staleInUse: boolean };

async function shaOf(p: Project, ref: Shot["startImage"]): Promise<string | null> {
  if (!ref) return null;
  try {
    return (await resolveRef(p.id, ref)).sha256;
  } catch {
    return null;
  }
}

/** Pass `ctx` when checking many shots of one project (it is loaded once). */
export async function shotFreshness(p: Project, s: Shot, ctx?: ProductionContext): Promise<ShotFreshness> {
  const prompts = enginePrompts(ctx ?? (await loadProductionContext(p)), s);
  const [startSha, audioSha, keyframeNow] = await Promise.all([shaOf(p, s.startImage), shaOf(p, s.audio), s.recipe && s.candidates.length ? keyframeSourceNow(p, s, prompts) : Promise.resolve(null)]);
  const candidates = Object.fromEntries(s.candidates.map((c) => [c.takeId, candidateFreshness(s, c, keyframeNow)]));
  const clipNow = clipSourceOf(s, prompts, startSha, s.technique === "talking" ? audioSha : null);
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
