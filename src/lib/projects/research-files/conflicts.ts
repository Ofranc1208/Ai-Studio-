/**
 * Factual conflicts between claims.
 * Purpose: keep conflict links valid, and stop two incompatible sentences both being allowed as facts.
 * A sentence that states the disagreement can still be allowed. Compatible sentences are not treated as exclusive.
 * Must not: approve a claim, or invent a conflict the claims do not state.
 */

const DISPUTE = /\b(accounts differ|one account|another account|disagreement|disagree|disputed|one source says|another source|later accounts differ)\b/i;

export type ConflictClaim = {
  id: string;
  text: string;
  support?: string;
  attribution?: string;
  conflictsWith?: string[];
};

export function isDisputeDescription(claim: ConflictClaim): boolean {
  if (claim.support === "conflict") return true;
  return DISPUTE.test(claim.text) || DISPUTE.test(claim.attribution ?? "");
}

/** A direct or partial sentence that does not itself describe the disagreement. */
export function isUnqualifiedFact(claim: ConflictClaim): boolean {
  if (isDisputeDescription(claim)) return false;
  return claim.support === "direct" || claim.support === "partial";
}

function years(text: string): Set<string> {
  return new Set(text.match(/\b(?:1[5-9]\d{2}|20\d{2})\b/g) ?? []);
}

function places(text: string): Set<string> {
  return new Set([...text.matchAll(/\b(?:in|at)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3})/g)].map((match) => match[1] ?? "").filter(Boolean));
}

function names(text: string): Set<string> {
  const body = text.replace(/^\s*[A-Z][A-Za-z'-]*\b/, "");
  return new Set([...body.matchAll(/\b[A-Z][A-Za-z'-]{2,}(?:\s+[A-Z][A-Za-z'-]{2,})*/g)].map((match) => match[0]));
}

/** True when both sentences assert a year or a place the other does not. Shared wording alone is not a conflict. */
export function competingValues(left: string, right: string): boolean {
  const leftYears = years(left);
  const rightYears = years(right);
  if (leftYears.size && rightYears.size && ![...leftYears].some((year) => rightYears.has(year))) return true;
  const leftPlaces = places(left);
  const rightPlaces = places(right);
  if (leftPlaces.size && rightPlaces.size && ![...leftPlaces].some((place) => rightPlaces.has(place))) return true;
  const leftNames = names(left);
  const rightNames = names(right);
  if (leftNames.size && rightNames.size && ![...leftNames].some((name) => rightNames.has(name))) return true;
  return false;
}

export function blocksUnqualifiedPair(left: ConflictClaim, right: ConflictClaim): boolean {
  if (left.id === right.id) return false;
  if (!isUnqualifiedFact(left) || !isUnqualifiedFact(right)) return false;
  const linked = (left.conflictsWith ?? []).includes(right.id) || (right.conflictsWith ?? []).includes(left.id);
  if (!linked) return false;
  return competingValues(left.text, right.text);
}

/** Ids of claims already allowed as facts that this sentence cannot join. */
export function conflictingAuthorizedIds(
  approving: ConflictClaim,
  claims: ConflictClaim[],
  decisions: { id: string; text: string; verified: boolean; provenance?: string }[],
): string[] {
  return claims.filter((other) => blocksUnqualifiedPair(approving, other)).filter((other) => {
    const row = decisions.find((decision) => decision.id === other.id && decision.text === other.text);
    return row?.verified === true && row.provenance === "owner";
  }).map((other) => other.id);
}

/** Drop unknown ids, then make a one-sided link mutual. An empty list is omitted. */
export function normalizeConflictLinks<T extends ConflictClaim>(claims: T[]): T[] {
  const ids = new Set(claims.map((claim) => claim.id));
  const refs = new Map(claims.map((claim) => [
    claim.id,
    new Set((claim.conflictsWith ?? []).filter((id) => ids.has(id) && id !== claim.id)),
  ]));
  for (const [id, set] of refs) {
    for (const other of set) refs.get(other)?.add(id);
  }
  return claims.map((claim) => {
    const list = [...(refs.get(claim.id) ?? [])];
    if (!list.length) {
      const next = { ...claim };
      delete next.conflictsWith;
      return next;
    }
    return { ...claim, conflictsWith: list };
  });
}
