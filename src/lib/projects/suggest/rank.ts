/**
 * Word ranking for a shortlist. A score of zero is not a recommendation.
 * Match is a whole word, so "formal" does not hit the label "formality".
 */
import { contentWords, wordHit } from "./rules";

export type Pick3 = { id: string; why: string; /** True when this asset can be used in a shot now. */ ready?: boolean };

export type Scored = { id: string; score: number };

export function parsePicks(raw: string, known: Set<string>): Pick3[] {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return [];
  try {
    const j = JSON.parse(m[0]) as { picks?: Array<{ id?: unknown; why?: unknown }> };
    const out: Pick3[] = [];
    for (const x of j.picks ?? []) {
      const id = typeof x.id === "string" ? x.id.trim() : "";
      if (!known.has(id) || out.some((o) => o.id === id)) continue;
      out.push({ id, why: typeof x.why === "string" ? x.why.trim().slice(0, 300) : "" });
      if (out.length === 3) break;
    }
    return out;
  } catch {
    return [];
  }
}

/** One brand boost. A hyphenated id and its spaced form are the same brand. */
export function scoreText(text: string, query: string, brandId: string | null): number {
  const hay = text.toLowerCase();
  let score = 0;
  for (const word of contentWords(query)) if (wordHit(hay, word)) score++;
  if (brandId) {
    const brand = brandId.toLowerCase();
    const phrase = brand.replace(/-/g, " ");
    if (hay.includes(brand) || (phrase !== brand && hay.includes(phrase))) score += 3;
  }
  return score;
}

export function scoreItems<T>(items: T[], idOf: (item: T) => string, textOf: (item: T) => string, query: string, brandId: string | null): Scored[] {
  return items
    .map((item) => ({ id: idOf(item), score: scoreText(textOf(item), query, brandId) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

export function rankByMatch<T>(items: T[], idOf: (item: T) => string, textOf: (item: T) => string, query: string, brandId: string | null, limit = 3): Pick3[] {
  return scoreItems(items, idOf, textOf, query, brandId)
    .slice(0, limit)
    .map((row) => ({ id: row.id, why: "Best word match with the topic and brand (the AI writer was not used)." }));
}

/** Eligible rows in score order. Zero scores are left out, so the best match is first. */
export function shortlist<T>(items: T[], idOf: (item: T) => string, textOf: (item: T) => string, query: string, brandId: string | null, limit = 12): T[] {
  const byId = new Map(items.map((item) => [idOf(item), item]));
  return scoreItems(items, idOf, textOf, query, brandId)
    .slice(0, limit)
    .map((row) => byId.get(row.id))
    .filter((item): item is T => Boolean(item));
}
