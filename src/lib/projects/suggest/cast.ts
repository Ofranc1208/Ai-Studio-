/**
 * Role-based casting. Every eligible actor is described to the model by the same evidence-based
 * brief; there is no word-match shortlist in front of the model. Eligible means a master portrait
 * exists and its approval is effective and not only an automated check.
 * The word match is only the labelled fallback when no model reply is usable.
 */
import { actorBrief, actorCapabilities, primaryVoice } from "@/lib/actors/capabilities";
import { actorReferencePins } from "@/lib/actors/approval";
import type { Actor } from "@/lib/actors/schema";
import { listActors } from "@/lib/actors/store";
import { readBrandProfile } from "@/lib/brands/store";
import type { Chat } from "@/lib/director/llm";
import { approvalAuthority, effectiveApproval } from "@/lib/quality/approval";
import { ask, type SuggestResult } from "./ask";
import { briefOf } from "./lines";
import { rankByMatch, type Pick3 } from "./rank";
import type { Project } from "../schema";

/** One role to cast: who the character is and what the performance needs. */
export type CharacterRequirement = { role: string; needs: string };

export async function castingEligible(actor: Actor): Promise<boolean> {
  if (!actor.references.masterPortrait || approvalAuthority(actor.approval) === "automated") return false;
  return effectiveApproval(actor.approval, await actorReferencePins(actor)).status === "approved";
}

/** The roles: the project's named cast roles when it has them, else one lead for the brief. */
export function requirementsOf(project: Project): CharacterRequirement[] {
  const named = project.cast.filter((c) => c.role.trim()).map((c) => ({ role: c.role.trim(), needs: "" }));
  return named.length ? named : [{ role: "lead", needs: "the main on-screen person for this brief" }];
}

const SYSTEM = [
  "You are a casting director for short videos. The story is fixed; cast performers to it, never change it.",
  "For each ROLE, consider every actor in ACTORS. Judge fit on apparent age, look, the format, the emotional register and actions the role needs, dialogue and voice, and the evidence level.",
  "Evidence levels: shown on video beats an approved still; an approved still does not prove the same thing on video; untested is not incapable but is a risk you must name.",
  "Respect casting cautions, known limitations and never-pair notes. Possible fictional roles are suggestions, not facts about the performer. Never claim personal experience, credentials or a testimonial.",
  'Pick up to 3 actors in total, best first, each with one plain sentence naming the role and the evidence or risk. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}',
].join(" ");

/** Up to 3 actors for the project's roles, chosen from the whole eligible library. */
export async function suggestCast(project: Project, chat?: Chat, actors?: Actor[], roles?: CharacterRequirement[]): Promise<SuggestResult> {
  const library = actors ?? (await listActors());
  const eligible = (await Promise.all(library.map(async (a) => ((await castingEligible(a)) ? a : null)))).filter((a): a is Actor => Boolean(a));
  if (!eligible.length) return { picks: [], source: "match", unavailable: "No actor has an approved master portrait." };
  const brand = project.brandId ? await readBrandProfile(project.brandId).catch(() => null) : null;
  const briefs = new Map(await Promise.all(eligible.map(async (a) => [a.id, actorBrief(a, await actorCapabilities(a), await primaryVoice(a))] as const)));
  const textOf = (a: Actor) => briefs.get(a.id) ?? a.id;
  const wanted = roles ?? requirementsOf(project);
  const user = [briefOf(project, brand), `ROLES\n${wanted.map((r) => `- ${r.role}${r.needs ? `: ${r.needs}` : ""}`).join("\n")}`, `ACTORS (${eligible.length}, the whole eligible library)\n${eligible.map(textOf).join("\n")}`].join("\n\n");
  const query = `${project.brief.topic} ${project.objective} ${wanted.map((r) => `${r.role} ${r.needs}`).join(" ")}`;
  const result = await ask({ projectId: project.id }, SYSTEM, user, new Set(eligible.map((a) => a.id)), chat, () => rankByMatch(eligible, (a) => a.id, textOf, query, project.brandId));
  return { ...result, picks: result.picks.map((pick: Pick3) => ({ ...pick, ready: true })) };
}
