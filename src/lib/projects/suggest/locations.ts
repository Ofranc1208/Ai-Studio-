/**
 * Location selection. A named place limits the set. An empty named set is not replaced.
 */
import { readBrandProfile } from "@/lib/brands/store";
import type { Chat } from "@/lib/director/llm";
import type { Location } from "@/lib/locations/store";
import { listLocations } from "@/lib/locations/store";
import { castOf } from "../cast";
import type { Project } from "../schema";
import { ask, type SuggestResult } from "./ask";
import { briefOf, locationLine, visionOf, withNote } from "./lines";
import { rankByMatch, shortlist, type Pick3 } from "./rank";
import { locationFits, placeLabel, requestedPlaces } from "./rules";

function stamp(picks: Pick3[], readyOf: (id: string) => boolean): Pick3[] {
  return picks.map((pick) => ({ ...pick, ready: readyOf(pick.id) }));
}

/** Top 3 locations. Pending plates can be named and are marked not ready. `query` overrides the brief topic. */
export async function suggestLocations(project: Project, chat?: Chat | null, locations?: Location[], castNotes?: string, query?: string): Promise<SuggestResult> {
  const listed = (locations ?? (await listLocations())).filter((location) => location.plates.length);
  const asked = query?.trim() || `${project.brief.topic} ${project.objective}`;
  const places = requestedPlaces(asked);
  const eligible = places.length ? listed.filter((location) => locationFits(placeLabel(location.profile.id, location.profile.displayName), asked, places)) : listed;
  if (places.length && !eligible.length) {
    return { picks: [], source: "match", unavailable: `The brief asks for ${places.join(" or ")} and no location matches. Nothing else was substituted.` };
  }
  const brand = project.brandId ? await readBrandProfile(project.brandId).catch(() => null) : null;
  const notes = new Map(await Promise.all(eligible.map(async (location) => [location.profile.id, await visionOf("location", location.profile.id, "plate")] as const)));
  const textOf = (location: Location) => withNote(locationLine(location), notes.get(location.profile.id) ?? null);
  const pool = shortlist(eligible, (location) => location.profile.id, textOf, asked, project.brandId);
  if (!pool.length) return { picks: [], source: "match", unavailable: "No location matches this brief." };
  const cast = castNotes ?? castOf(project).map((member) => member.actorId).join(", ");
  const readyOf = (id: string) => Boolean(eligible.find((location) => location.profile.id === id)?.plates.some((plate) => plate.status === "approved"));
  const limitNote = places.length
    ? "The list is already limited to the place the brief named."
    : "The brief did not name a place. Choose from this shortlist of the whole library.";
  const system = `You pick filming locations for short vertical videos. From the LOCATIONS list pick the 3 best sets for this video, best first (the first is the main set), each with one plain sentence on why. ${limitNote} A plate marked pending_review can be recommended and must be described as waiting for approval. It cannot be treated as ready to shoot. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  const result = await ask({ projectId: project.id }, system, `${briefOf(project, brand)}\nCAST: ${cast || "not chosen yet"}\n\nLOCATIONS\n${pool.map(textOf).join("\n")}`, new Set(pool.map((location) => location.profile.id)), chat, () => rankByMatch(pool, (location) => location.profile.id, textOf, asked, project.brandId));
  const picks = stamp(result.picks, readyOf);
  const unavailable = places.length && picks.length && picks.every((pick) => !pick.ready) ? `${places.join(" or ")} matches, and none of those plates are approved yet.` : undefined;
  return { ...result, picks, ...(unavailable ? { unavailable } : {}) };
}
