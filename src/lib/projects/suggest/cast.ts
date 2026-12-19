/**
 * Actor selection. Eligible means approved and a master portrait exists.
 * This file coordinates the shortlist and the model. It does not rank or parse.
 */
import type { Actor } from "@/lib/actors/schema";
import { listActors } from "@/lib/actors/store";
import { readBrandProfile } from "@/lib/brands/store";
import type { Chat } from "@/lib/director/llm";
import { ask, type SuggestResult } from "./ask";
import { actorLine, briefOf, visionOf, withNote } from "./lines";
import { rankByMatch, shortlist, type Pick3 } from "./rank";
import type { Project } from "../schema";

function stamp(picks: Pick3[]): Pick3[] {
  return picks.map((pick) => ({ ...pick, ready: true }));
}

/** Top 3 actors from the approved library. A zero word score is not offered. `query` overrides the brief topic. */
export async function suggestCast(project: Project, chat?: Chat | null, actors?: Actor[], query?: string): Promise<SuggestResult> {
  const all = (actors ?? (await listActors())).filter((actor) => actor.approval.status === "approved" && actor.references.masterPortrait);
  const brand = project.brandId ? await readBrandProfile(project.brandId).catch(() => null) : null;
  const asked = query?.trim() || `${project.brief.topic} ${project.objective}`;
  const notes = new Map(await Promise.all(all.map(async (actor) => [actor.id, await visionOf("actor", actor.id, "master")] as const)));
  const textOf = (actor: Actor) => withNote(actorLine(actor), notes.get(actor.id) ?? null);
  const pool = shortlist(all, (actor) => actor.id, textOf, asked, project.brandId);
  if (!pool.length) return { picks: [], source: "match", unavailable: "No approved actor matches this brief." };
  const system = `You cast short vertical videos. From the ACTORS list pick the 3 best presenters for this video, best first, each with one plain sentence on why (fit with the topic, audience and brand tone). Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  const result = await ask({ projectId: project.id }, system, `${briefOf(project, brand)}\n\nACTORS\n${pool.map(textOf).join("\n")}`, new Set(pool.map((actor) => actor.id)), chat, () => rankByMatch(pool, (actor) => actor.id, textOf, asked, project.brandId));
  return { ...result, picks: stamp(result.picks) };
}
