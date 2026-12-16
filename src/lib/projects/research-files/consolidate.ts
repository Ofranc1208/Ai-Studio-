/**
 * Merges claims that state the same proposition.
 * Purpose: one sentence per fact, so the owner reviews it once and the platforms receive it once.
 * Inputs: the checked claims from one synthesis reply.
 * Outputs: the claims with near-copies merged, and a record of every merge.
 * Dependencies: none. No model.
 * Side effects: none.
 * Consumers: synthesize.ts.
 * Must not: merge claims with different support, merge two sides of a conflict, drop an attribution, or decide what is minor.
 *   Which details deserve a claim is the protocol's judgment, not this file's. This only removes repeats.
 * Tests: consolidate.test.ts.
 */
import type { CheckedCreative } from "./contract";

type Claim = CheckedCreative["claims"][number];

const SHORT = new Set(["the", "and", "that", "with", "for", "was", "were", "his", "her", "its", "had", "has", "from", "this", "into", "which", "also"]);

function tokens(text: string): Set<string> {
  return new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 3 && !SHORT.has(word)));
}

/** Share of words the two sentences have in common. */
export function overlap(a: string, b: string): number {
  const left = tokens(a);
  const right = tokens(b);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared += 1;
  return shared / (left.size + right.size - shared);
}

/** Share of the shorter sentence's words that the longer one also has. High when one sentence is the other plus a qualification. */
export function containment(a: string, b: string): number {
  const left = tokens(a);
  const right = tokens(b);
  const [small, large] = left.size <= right.size ? [left, right] : [right, left];
  if (!small.size) return 0;
  let shared = 0;
  for (const word of small) if (large.has(word)) shared += 1;
  return shared / small.size;
}

const NEGATION = /\b(not|no|never|without|neither|nor|none|cannot|didn't|wasn't|isn't|doesn't)\b/gi;

/** "He tested it" and "He did not test it" share words but are opposite facts. */
function sameNegation(a: string, b: string): boolean {
  const marks = (text: string) => (text.match(NEGATION) ?? []).map((m) => m.toLowerCase()).sort().join(",");
  return marks(a) === marks(b);
}

/** The same proposition: nearly the same words, or one sentence is the other with a qualification added. */
export function sameProposition(a: string, b: string, threshold = 0.8): boolean {
  if (!sameNegation(a, b)) return false;
  const jaccard = overlap(a, b);
  return jaccard >= threshold || (containment(a, b) >= 0.95 && jaccard >= 0.6);
}

/** Numbers and years must agree, or the two sentences are different facts. */
function sameFigures(a: string, b: string): boolean {
  const figures = (text: string) => (text.match(/\d+(?:[.,]\d+)?/g) ?? []).sort().join(",");
  return figures(a) === figures(b);
}

export type ClaimMerge = { kept: string; dropped: string; similarity: number };

export function consolidateClaims(claims: Claim[], threshold = 0.8): { claims: Claim[]; merges: ClaimMerge[] } {
  const kept: Claim[] = [];
  const merges: ClaimMerge[] = [];
  const replaced = new Map<string, string>();
  for (const claim of claims) {
    const twin = kept.find((other) => {
      if (other.support !== claim.support || other.quoteMatched !== claim.quoteMatched) return false;
      if ((other.conflictsWith ?? []).includes(claim.id) || (claim.conflictsWith ?? []).includes(other.id)) return false;
      if (!sameFigures(other.text, claim.text)) return false;
      return sameProposition(other.text, claim.text, threshold);
    });
    if (!twin) {
      kept.push({ ...claim });
      continue;
    }
    const similarity = Math.round(overlap(twin.text, claim.text) * 100) / 100;
    merges.push({ kept: twin.id, dropped: claim.id, similarity });
    replaced.set(claim.id, twin.id);
    // A longer sentence usually carries a qualification the shorter one left out.
    if (claim.text.length > twin.text.length) {
      twin.text = claim.text;
      twin.quote = claim.quote;
      twin.sourceId = claim.sourceId;
    }
    const attributions = [twin.attribution, claim.attribution].map((x) => x?.trim() ?? "").filter(Boolean);
    const joined = [...new Set(attributions)].join("; ");
    if (joined) twin.attribution = joined;
    const links = [...new Set([...(twin.conflictsWith ?? []), ...(claim.conflictsWith ?? [])])];
    if (links.length) twin.conflictsWith = links;
  }
  const remapped = kept.map((claim) => {
    if (!claim.conflictsWith?.length) return claim;
    const links = [...new Set(claim.conflictsWith.map((id) => replaced.get(id) ?? id))].filter((id) => id !== claim.id);
    return { ...claim, conflictsWith: links };
  });
  return { claims: remapped, merges };
}
