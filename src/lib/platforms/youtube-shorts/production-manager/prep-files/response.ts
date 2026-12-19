/**
 * One preparation reply.
 * Purpose: accept or discard the model JSON, then build roles from it.
 * Inputs: occurrences, eligible candidates, and the raw reply.
 * Outputs: roles, or null when the reply is discarded.
 * Dependencies: the preparation record types.
 * Side effects: none.
 * Consumers: prep.ts.
 * Must not: import prep.ts, write a file, or select a pending asset.
 */
import { z } from "zod";
import { PREP_KINDS, type Candidate, type Occurrence, type PrepKind, type PrepRecord, type PrepRole } from "./record";

const ModelResponse = z.object({
  links: z.array(z.object({
    roleId: z.string().min(1),
    kind: z.enum(PREP_KINDS),
    occurrenceIndexes: z.array(z.number().int().nonnegative()).min(1),
    confidence: z.enum(["same", "unsure"]),
  })),
  selections: z.array(z.object({
    roleId: z.string(),
    libraryId: z.string().nullable(),
    traits: z.array(z.string()),
    reason: z.string(),
  })),
  missing: z.array(z.object({
    roleId: z.string(),
    kind: z.enum(PREP_KINDS),
    why: z.string(),
    prompt: z.string(),
  })),
  unresolved: z.array(z.string()),
});

type ParsedModel = z.infer<typeof ModelResponse>;

function traitsOf(text: string, stated: string[]): string[] {
  const traits = [...stated];
  if (/laborator/i.test(text) && !traits.some((trait) => /laborator/i.test(trait))) traits.push("laboratory");
  return traits.map((trait) => trait.trim()).filter(Boolean);
}

function meets(candidate: Candidate, traits: string[]): boolean {
  const hay = `${candidate.id} ${candidate.line}`.toLowerCase();
  return traits.every((trait) => hay.includes(trait.toLowerCase()));
}

function emptyRole(id: string, kind: PrepKind, occurrences: Occurrence[], standing: PrepRole["standing"]): PrepRole {
  return {
    id, kind, occurrences, selection: null, ownerOverride: false, adaptations: [], standing,
    slotFit: "unknown", slotNote: "", stale: false,
  };
}

export function validateResponse(raw: string, occurrences: Occurrence[], candidates: Candidate[][], splits: string[]): ParsedModel | null {
  let parsed: ParsedModel;
  try {
    const json = JSON.parse(raw) as unknown;
    const result = ModelResponse.safeParse(json);
    if (!result.success) return null;
    parsed = result.data;
  } catch {
    return null;
  }
  const seen = new Set<number>();
  for (const link of parsed.links) {
    const rows = link.occurrenceIndexes.map((index) => occurrences[index]);
    if (rows.some((row) => !row || row.kind !== link.kind)) return null;
    if (link.occurrenceIndexes.some((index) => seen.has(index))) return null;
    link.occurrenceIndexes.forEach((index) => seen.add(index));
    if (link.confidence !== "same") continue;
    if (rows.length < 2) return null;
    if (rows.some((row) => splits.includes(`${row.kind}:${row.text}`))) return null;
    if (!rows.some((row) => row.need === "reuse" || row.need === "adapt")) return null;
    if (link.kind === "person" && rows.every((row) => row.need === "create")) return null;
  }
  const known = new Set(candidates.flat().map((candidate) => candidate.id));
  for (const selection of parsed.selections) {
    if (!parsed.links.some((link) => link.roleId === selection.roleId)) return null;
    if (selection.libraryId && !known.has(selection.libraryId)) return null;
  }
  return parsed;
}

export function rolesFrom(occurrences: Occurrence[], parsed: ParsedModel | null, candidates: Candidate[][], previous: PrepRecord | null): PrepRole[] {
  const grouped = new Map<number, { id: string; confidence: "same" | "unsure" | "none" }>();
  if (parsed) {
    for (const link of parsed.links) {
      for (const index of link.occurrenceIndexes) grouped.set(index, { id: link.roleId, confidence: link.confidence });
    }
  }
  const buckets = new Map<string, { kind: PrepKind; indexes: number[]; confidence: "same" | "unsure" | "none" }>();
  occurrences.forEach((occurrence, index) => {
    const group = grouped.get(index);
    const key = group?.confidence === "same" ? group.id : `solo-${index}`;
    const current = buckets.get(key) ?? { kind: occurrence.kind, indexes: [], confidence: group?.confidence ?? "none" };
    current.indexes.push(index);
    buckets.set(key, current);
  });
  return [...buckets.entries()].map(([id, bucket]) => {
    const rows = bucket.indexes.map((index) => occurrences[index]!);
    const prior = previous?.roles.find((role) => role.ownerOverride && role.kind === bucket.kind && role.occurrences.some((item) => rows.some((row) => row.text === item.text)));
    if (prior) return { ...prior, id, occurrences: rows, stale: false };
    const priorPending = previous?.roles.find((role) => role.standing === "pending-review" && role.kind === bucket.kind && role.occurrences.some((item) => rows.some((row) => row.text === item.text)));
    const pool = bucket.indexes.flatMap((index) => candidates[index] ?? []);
    const unique = [...new Map(pool.map((candidate) => [candidate.id, candidate])).values()];
    const pending = unique.filter((candidate) => candidate.standing === "pending");
    if (bucket.confidence !== "same") {
      if (pending.length > 0 || priorPending) {
        return { ...(priorPending ?? emptyRole(id, bucket.kind, rows, "pending-review")), id, occurrences: rows, selection: null, standing: "pending-review", stale: false, slotNote: priorPending?.slotNote || "A matching reference is waiting for approval." };
      }
      return emptyRole(id, bucket.kind, rows, bucket.confidence === "unsure" ? "unsure" : "abstain");
    }
    const selection = parsed?.selections.find((item) => item.roleId === id);
    const traits = traitsOf(rows.map((row) => row.text).join(" "), selection?.traits ?? []);
    const hits = unique.filter((candidate) => candidate.standing !== "pending" && meets(candidate, traits));
    if (hits.length === 1) {
      return {
        ...emptyRole(id, bucket.kind, rows, "selected"),
        selection: { libraryId: hits[0]!.id, version: 1, reason: selection?.reason || "One eligible candidate meets every required trait.", by: "shortsProduction" },
        adaptations: rows.filter((row) => row.need === "adapt").map((row) => row.text),
      };
    }
    if (hits.length > 1) return { ...emptyRole(id, bucket.kind, rows, "ambiguous"), slotNote: "More than one eligible candidate meets the required traits." };
    if (pending.length > 0 || priorPending) {
      return {
        ...(priorPending ?? emptyRole(id, bucket.kind, rows, "pending-review")),
        id,
        occurrences: rows,
        standing: "pending-review",
        selection: null,
        stale: false,
        slotNote: priorPending?.slotNote || "A matching reference is waiting for approval.",
      };
    }
    const missing = parsed?.missing.find((item) => item.roleId === id);
    return { ...emptyRole(id, bucket.kind, rows, "missing"), slotNote: missing?.why || "No eligible candidate meets the required traits.", adaptations: missing?.prompt ? [missing.prompt] : [] };
  });
}
