/**
 * The Master Content Brief record and the evidence checks.
 * Purpose: one JSON shape, and a check that a quotation is only a string match.
 * Inputs: Sol's creative JSON and the source excerpts stored by the coordinator.
 * Outputs: a brief whose quotes and support labels have been checked.
 * Dependencies: zod. No network. No model.
 * Side effects: none.
 * Consumers: research.ts, the brief review screen.
 * Must not: set owner approval, invent a source id, or treat a matching sentence as proof.
 * Tests: research.test.ts.
 */
import { z } from "zod";

export const SUPPORT = ["direct", "partial", "conflict", "unsupported"] as const;

export const SourceSchema = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string(),
  publisher: z.string(),
  retrievedAt: z.string(),
  publishedAt: z.string().nullable(),
  excerpt: z.string(),
  sha256: z.string(),
  kind: z.enum(["price", "regulation", "general"]),
  freshUntil: z.string(),
});

export const BriefSchema = z.object({
  schema: z.literal("studio.masterBrief.v1"),
  status: z.enum(["incomplete", "pending_review", "approved", "rejected"]),
  note: z.string(),
  decisionId: z.string(),
  topic: z.string(),
  originalTopic: z.string(),
  lunaTopics: z.array(z.string()),
  solRecommendedId: z.string().nullable(),
  selectedDiffersFromRecommendation: z.boolean(),
  protocolSha256: z.string(),
  queries: z.tuple([z.string(), z.string()]),
  sources: z.array(SourceSchema),
  centralMessage: z.string(),
  audience: z.string(),
  whyTheyCare: z.string(),
  discoveries: z.array(z.object({
    text: z.string(),
    whyInteresting: z.string(),
    creativeUse: z.string(),
    type: z.enum(["from_source", "inference", "illustration"]),
    sourceIds: z.array(z.string()),
  })),
  questions: z.array(z.string()),
  opportunities: z.array(z.string()),
  comparisons: z.array(z.object({ text: z.string(), illustration: z.boolean() })),
  before: z.string(),
  after: z.string(),
  engagement: z.array(z.string()),
  claims: z.array(z.object({
    id: z.string(),
    text: z.string(),
    sourceId: z.string(),
    quote: z.string(),
    quoteMatched: z.boolean(),
    support: z.enum(SUPPORT),
  })),
  limits: z.array(z.string()),
  disclaimer: z.string(),
  restrictions: z.string(),
  topicReviewRequired: z.boolean(),
  approval: z.object({ status: z.enum(["approved", "rejected"]), by: z.string(), at: z.string(), notes: z.string() }).nullable(),
});

export type MasterBrief = z.infer<typeof BriefSchema>;
export type ResearchSource = z.infer<typeof SourceSchema>;

export const CreativeSchema = z.object({
  centralMessage: z.string().min(1),
  audience: z.string().min(1),
  whyTheyCare: z.string().min(1),
  discoveries: BriefSchema.shape.discoveries.min(1).max(6),
  questions: z.array(z.string()).max(6),
  opportunities: z.array(z.string()).max(8),
  comparisons: BriefSchema.shape.comparisons.max(4),
  before: z.string().min(1),
  after: z.string().min(1),
  engagement: z.array(z.string()).max(4),
  claims: z.array(z.object({
    id: z.string(),
    text: z.string().min(1),
    sourceId: z.string(),
    quote: z.string(),
    support: z.enum(SUPPORT),
  })).max(6),
  limits: z.array(z.string()).max(6),
  topicReviewRequired: z.boolean(),
});

export type CreativeDraft = z.infer<typeof CreativeSchema>;

export function normalizePassage(s: string): string {
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

/** A quotation match is a string check. It is not a judgment that the claim is true. */
export function quoteInSource(quote: string, excerpt: string): boolean {
  const q = normalizePassage(quote);
  if (q.length < 24) return false;
  return normalizePassage(excerpt).includes(q);
}

export type CheckedCreative = Omit<CreativeDraft, "claims"> & {
  claims: Array<CreativeDraft["claims"][number] & { quoteMatched: boolean }>;
};

export function applyEvidence(creative: CreativeDraft, sources: ResearchSource[]): CheckedCreative {
  const byId = new Map(sources.map((s) => [s.id, s]));
  return {
    ...creative,
    discoveries: creative.discoveries.map((d) => {
      const sourceIds = d.sourceIds.filter((id) => byId.has(id));
      return { ...d, sourceIds, type: d.type === "from_source" && sourceIds.length === 0 ? "inference" as const : d.type };
    }),
    claims: creative.claims.map((c) => {
      const source = byId.get(c.sourceId);
      const quoteMatched = Boolean(source) && quoteInSource(c.quote, source?.excerpt ?? "");
      return { ...c, quoteMatched, support: quoteMatched ? c.support : "unsupported" as const };
    }),
  };
}
