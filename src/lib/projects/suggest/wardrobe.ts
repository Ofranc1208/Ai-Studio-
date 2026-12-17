/**
 * Wardrobe selection. Cut, style and fit are decided before any model call.
 * A missing named style is not replaced with a different category.
 */
import type { Chat } from "@/lib/director/llm";
import type { Scope } from "@/lib/cost/ledger";
import { listOutfits } from "@/lib/wardrobe/store";
import type { Outfit as OutfitRecord } from "@/lib/wardrobe/schema";
import { ask, type SuggestResult } from "./ask";
import { outfitLine, visionOf, withNote } from "./lines";
import { rankByMatch, shortlist, type Pick3 } from "./rank";
import { allowedCuts, requestedFit, requestedStyles } from "./rules";

export type WardrobeContext = { actorGender?: string; projectId?: string };

function stamp(picks: Pick3[], readyOf: (id: string) => boolean): Pick3[] {
  return picks.map((pick) => ({ ...pick, ready: readyOf(pick.id) }));
}

/** Top outfits. Held boards are out. Evening is a time of day, not a dress code. */
export async function suggestOutfits(query: string, chat?: Chat | null, outfits?: OutfitRecord[], context?: WardrobeContext): Promise<SuggestResult> {
  const cuts = allowedCuts(query, context?.actorGender ?? "");
  const styles = requestedStyles(query);
  const fit = requestedFit(query);
  let eligible = (outfits ?? (await listOutfits())).filter((outfit) => !outfit.hold && cuts.includes(outfit.cut));
  if (styles.length) {
    const styled = eligible.filter((outfit) => styles.includes(outfit.category));
    if (!styled.length) return { picks: [], source: "match", unavailable: `No ${cuts.join(" or ")} outfit in ${styles.join(" or ")}. A different cut or style was not substituted.` };
    eligible = styled;
  }
  if (fit) {
    const fitted = eligible.filter((outfit) => outfit.fit.toLowerCase().includes(fit.replace(" fit", "")));
    if (!fitted.length) return { picks: [], source: "match", unavailable: `No ${cuts.join(" or ")} outfit with a ${fit}. A different fit was not substituted.` };
    eligible = fitted;
  }
  const notes = new Map(await Promise.all(eligible.map(async (outfit) => [outfit.id, await visionOf("outfit", outfit.id, "board")] as const)));
  const textOf = (outfit: OutfitRecord) => withNote(`${outfitLine(outfit)}; approval ${outfit.approval.status}; ${outfit.approval.status === "approved" && outfit.file ? "eligible now" : "awaiting approval"}`, notes.get(outfit.id) ?? null);
  const pool = shortlist(eligible, (outfit) => outfit.id, textOf, query, null);
  if (!pool.length) return { picks: [], source: "match", unavailable: "No outfit matches this brief." };
  const system = `You choose wardrobe for a short video. From the OUTFITS list pick the 3 best, best first, each with one plain sentence on why (cut, occasion, formality and place). The list already matches the actor's clothing cut, or the cut the brief asked to override. A board awaiting approval can be recommended and must be described that way. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  const scope: Scope = context?.projectId ? { projectId: context.projectId } : { studio: "suggest" };
  const result = await ask(scope, system, `ACTOR CUT: ${context?.actorGender || "not chosen"}\nALLOWED CUTS: ${cuts.join(", ")}\nTOPIC: ${query}\n\nOUTFITS\n${pool.map(textOf).join("\n")}`, new Set(pool.map((outfit) => outfit.id)), chat, () => rankByMatch(pool, (outfit) => outfit.id, textOf, query, null));
  return { ...result, picks: stamp(result.picks, (id) => { const outfit = eligible.find((item) => item.id === id); return Boolean(outfit && outfit.approval.status === "approved" && outfit.file); }) };
}
