/**
 * Prop selection. A held still is reported and never replaced by a different object.
 * This does not write a project and it does not set sheetFile.
 */
import type { Scope } from "@/lib/cost/ledger";
import type { Chat } from "@/lib/director/llm";
import { listPropRefs, type PropRef } from "@/lib/library/prop-refs";
import { ask, type SuggestResult } from "./ask";
import { propLine } from "./lines";
import { rankByMatch, shortlist, type Pick3 } from "./rank";
import { contentWords, wordHit } from "./rules";

function stamp(picks: Pick3[], readyOf: (id: string) => boolean): Pick3[] {
  return picks.map((pick) => ({ ...pick, ready: readyOf(pick.id) }));
}

function propTokens(prop: PropRef): string[] {
  return contentWords(`${prop.name} ${prop.id.replace(/-/g, " ")}`);
}

function namedProps(props: PropRef[], query: string): PropRef[] {
  const hay = query.toLowerCase();
  return props.filter((prop) => propTokens(prop).some((word) => wordHit(hay, word)));
}

/** Top 3 generic prop stills. Named held props stay visible in unavailable. */
export async function suggestProps(query: string, chat?: Chat | null, props?: PropRef[], projectId?: string): Promise<SuggestResult> {
  const source = props ?? (await listPropRefs());
  const listed = source.filter((prop) => !prop.hold && prop.status !== "rejected");
  const named = namedProps(listed, query);
  const heldNamed = namedProps(source.filter((prop) => Boolean(prop.hold)), query);
  if (!named.length && heldNamed.length) {
    return { picks: [], source: "match", unavailable: `${heldNamed.map((prop) => prop.id).join(", ")} matches the brief and is held. A different object was not substituted.` };
  }
  const eligible = named.length ? named : listed;
  const pool = shortlist(eligible, (prop) => prop.id, propLine, query, null);
  if (!pool.length) return { picks: [], source: "match", unavailable: "No prop matches this brief." };
  const system = `You choose generic objects for a short video. From the PROPS list pick the 3 best, best first, each with one plain sentence on why. The list is already limited when the brief names an object. A still awaiting approval can be recommended and must be described that way. Do not invent a branded product. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  const scope: Scope = projectId ? { projectId } : { studio: "suggest" };
  const result = await ask(scope, system, `TOPIC: ${query}\n\nPROPS\n${pool.map(propLine).join("\n")}`, new Set(pool.map((prop) => prop.id)), chat, () => rankByMatch(pool, (prop) => prop.id, propLine, query, null));
  const picks = stamp(result.picks, (id) => eligible.find((prop) => prop.id === id)?.status === "approved");
  const notes: string[] = [];
  if (heldNamed.length) notes.push(`${heldNamed.map((prop) => prop.id).join(", ")} matches the brief and is held.`);
  if (named.length && picks.length && picks.every((pick) => !pick.ready)) notes.push(`${named.map((prop) => prop.id).join(", ")} matches and is not approved yet.`);
  return { ...result, picks, ...(notes.length ? { unavailable: notes.join(" ") } : {}) };
}
