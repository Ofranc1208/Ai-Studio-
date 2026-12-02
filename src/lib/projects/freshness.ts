/** Edited fields and stale media for one shot, for the storyboard and shot pages (reads the current start image and audio). */
import { candidateFreshness, editedFields, takeFreshness, type Freshness } from "./baseline";
import { resolveRef } from "./refs";
import type { DirectorField, Project, Shot } from "./schema";

export type ShotFreshness = { edited: DirectorField[]; candidates: Record<string, Freshness>; takes: Record<string, Freshness>; staleInUse: boolean };

async function shaOf(p: Project, ref: Shot["startImage"]): Promise<string | null> {
  if (!ref) return null;
  try {
    return (await resolveRef(p.id, ref)).sha256;
  } catch {
    return null;
  }
}

export async function shotFreshness(p: Project, s: Shot): Promise<ShotFreshness> {
  const [startSha, audioSha] = await Promise.all([shaOf(p, s.startImage), shaOf(p, s.audio)]);
  const candidates = Object.fromEntries(s.candidates.map((c) => [c.takeId, candidateFreshness(s, c)]));
  const takes = Object.fromEntries(s.takes.map((t) => [t.takeId, takeFreshness(s, t, startSha, s.technique === "talking" ? audioSha : null)]));
  // The image in use is the newest candidate when the shot points at its scene; flag it if that one is stale.
  const last = s.candidates[s.candidates.length - 1];
  const imageStale = Boolean(last && s.startImage?.kind === last.kind && s.startImage.id === last.id && candidates[last.takeId] === "stale");
  const takeStale = Boolean(s.selectedTakeId && takes[s.selectedTakeId] === "stale");
  return { edited: editedFields(s), candidates, takes, staleInUse: imageStale || takeStale };
}
