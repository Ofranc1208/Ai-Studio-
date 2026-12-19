/**
 * The YouTube Shorts Content Brief contract.
 * Purpose: the creative decisions Luna returns, plus the checks the server applies before a save.
 * Inputs: a model reply or an owner edit.
 * Outputs: a parsed creative object, or the reasons it cannot be stored.
 * Dependencies: zod.
 * Side effects: none.
 * Consumers: generate, review, and the Content tab.
 * Must not: accept a script, a shot list, or a refused claim used as material.
 * Tests: brief-intelligence.test.ts.
 */
import { z } from "zod";
import type { BriefHandoff, HandoffClaim } from "@/lib/projects/research-files/handoff";
import { youtubeHeadlineError } from "@/lib/projects/start/text";

const ClaimRef = z.object({
  id: z.string().min(1).max(40),
  use: z.string().min(1).max(500),
});

export const CreativeSchema = z.object({
  headlineOptions: z.tuple([
    z.string().min(2).max(100),
    z.string().min(2).max(100),
    z.string().min(2).max(100),
  ]),
  recommendedHeadline: z.string().min(2).max(100),
  headlineReason: z.string().min(1).max(500),
  strategy: z.string().min(1).max(4000),
  opening: z.string().min(1).max(2000),
  progression: z.string().min(1).max(4000),
  payoff: z.string().min(1).max(2000),
  targetDurationSeconds: z.number().int().min(1).max(50),
  exclude: z.array(z.string().min(1).max(500)).max(12).default([]),
  claimPlan: z.array(ClaimRef).max(24).default([]),
});

export type ShortsCreative = z.infer<typeof CreativeSchema>;

const FactSnap = z.object({
  id: z.string(),
  authorizationId: z.string(),
  text: z.string(),
  support: z.enum(["direct", "partial", "conflict", "unsupported"]),
  attribution: z.string(),
  quote: z.string(),
  standing: z.enum(["allowed", "refused", "undecided"]),
});

export const ShortsBriefSchema = z.object({
  schema: z.literal("studio.youtubeShortsBrief.v1"),
  status: z.enum(["pending_review", "approved", "rejected", "stale"]),
  publicationBlocked: z.boolean(),
  blockReason: z.string().default(""),
  revision: z.string(),
  generationId: z.string(),
  methodologySha256: z.string(),
  parentSha256: z.string(),
  authorizationSha256: z.string(),
  creative: CreativeSchema,
  selectedHeadline: z.string().min(2).max(100),
  facts: z.object({
    allowed: z.array(FactSnap),
    undecided: z.array(FactSnap),
    refused: z.array(FactSnap),
  }),
  approval: z.object({
    status: z.enum(["approved", "rejected"]),
    by: z.string(),
    at: z.string(),
    notes: z.string(),
  }).nullable(),
  updatedAt: z.string(),
});

export type ShortsBrief = z.infer<typeof ShortsBriefSchema>;

/**
 * The JSON Schema sent with structured output. It is projected from the department schema.
 * Strict structured output accepts objects, strings, arrays, enums, integers, and booleans.
 * String length limits are included. The three-title count and claim checks stay in this file.
 */
export function shortsBriefResponseSchema(schema: z.ZodTypeAny = CreativeSchema): Record<string, unknown> {
  if (schema instanceof z.ZodDefault) return shortsBriefResponseSchema(schema.removeDefault());
  if (schema instanceof z.ZodString) {
    const described: Record<string, unknown> = { type: "string" };
    for (const check of schema._def.checks) {
      if (check.kind === "min") described.minLength = check.value;
      if (check.kind === "max") described.maxLength = check.value;
    }
    return described;
  }
  if (schema instanceof z.ZodNumber) return { type: "integer" };
  if (schema instanceof z.ZodBoolean) return { type: "boolean" };
  if (schema instanceof z.ZodEnum) return { type: "string", enum: [...schema.options] };
  if (schema instanceof z.ZodArray) return { type: "array", items: shortsBriefResponseSchema(schema.element) };
  if (schema instanceof z.ZodTuple) {
    const items = (schema.items as z.ZodTypeAny[]).map((item) => shortsBriefResponseSchema(item));
    const first = JSON.stringify(items[0]);
    if (!items.length || items.some((item) => JSON.stringify(item) !== first)) {
      throw new Error("The Content Brief schema has a tuple Luna cannot describe as one array.");
    }
    return { type: "array", items: items[0] };
  }
  if (schema instanceof z.ZodObject) {
    const properties = Object.fromEntries(Object.entries(schema.shape).map(([key, value]) => [key, shortsBriefResponseSchema(value as z.ZodTypeAny)]));
    return { type: "object", additionalProperties: false, properties, required: Object.keys(properties) };
  }
  throw new Error("The Content Brief schema has a type Luna's structured output does not accept.");
}

/** Field-level reasons a reply cannot be parsed. Empty means the contract accepts it. */
export function creativeContractIssues(raw: string): string[] {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return ["The reply was not a JSON object."];
  let value: unknown;
  try {
    value = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return ["The reply was not valid JSON."];
  }
  const parsed = CreativeSchema.safeParse(value);
  if (parsed.success) return [];
  return parsed.error.issues.map((issue) => {
    const where = issue.path.length ? issue.path.map(String).join(".") : "reply";
    return `${where}: ${issue.message}`;
  });
}

export function parseCreative(raw: string): ShortsCreative {
  const issues = creativeContractIssues(raw);
  if (issues.length) throw new Error(issues[0]);
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  return CreativeSchema.parse(JSON.parse(raw.slice(start, end + 1)));
}

function prose(creative: ShortsCreative): string {
  return [
    creative.strategy,
    creative.opening,
    creative.progression,
    creative.payoff,
    creative.headlineReason,
    creative.recommendedHeadline,
    ...creative.headlineOptions,
    ...creative.exclude,
    ...creative.claimPlan.map((item) => `${item.id} ${item.use}`),
  ].join("\n");
}

function headlineProblems(creative: ShortsCreative): string[] {
  const options = creative.headlineOptions.map((line) => line.replace(/\s+/g, " ").trim());
  if (new Set(options).size < 3) return ["The three YouTube titles must be distinct."];
  const recommended = creative.recommendedHeadline.replace(/\s+/g, " ").trim();
  if (!options.includes(recommended)) return ["The recommended YouTube title must be one of the three options."];
  return [];
}

function uses(text: string, claim: string): boolean {
  const sentence = claim.trim();
  return sentence.length > 0 && text.includes(sentence);
}

/**
 * Reasons the creative text cannot be stored. Empty means it may be saved.
 * An exact copy of a refused sentence is rejected. A paraphrase is not detected here.
 * Claim standing stays on the fact snapshot. This function does not authorize a claim.
 */
export function creativeProblems(creative: ShortsCreative, handoff: BriefHandoff): string[] {
  const problems: string[] = [];
  if (creative.targetDurationSeconds > 50) problems.push("This Short is planned for at most 50 seconds.");
  problems.push(...headlineProblems(creative));
  const known = new Set(handoff.claims.map((claim) => claim.id));
  const body = prose(creative);
  for (const item of creative.claimPlan) {
    if (!known.has(item.id)) problems.push(`The claim plan names ${item.id}, which is not in this handoff.`);
    const claim = handoff.claims.find((row) => row.id === item.id);
    if (claim?.standing === "refused") problems.push(`A refused claim is used as material: ${claim.text}`);
  }
  for (const claim of handoff.claims) {
    if (claim.standing === "refused" && uses(body, claim.text)) {
      problems.push(`A refused claim is used as material: ${claim.text}`);
    }
  }
  return problems;
}

export function selectedHeadlineError(selected: string): string | null {
  return youtubeHeadlineError(selected);
}

export function factSnap(claim: HandoffClaim) {
  return {
    id: claim.id,
    authorizationId: claim.authorizationId,
    text: claim.text,
    support: claim.support,
    attribution: claim.attribution,
    quote: claim.quote,
    standing: claim.standing,
  };
}
