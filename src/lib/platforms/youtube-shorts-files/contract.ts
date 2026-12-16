/**
 * The YouTube Shorts Content Brief contract.
 * Purpose: the creative decisions for one Short, plus the factual snapshot the server attaches.
 * Inputs: a model reply or an owner edit.
 * Outputs: a parsed creative object, or the reasons it cannot be stored.
 * Dependencies: zod.
 * Side effects: none.
 * Consumers: generate, review, and the Content tab.
 * Must not: accept a script, a shot list, a refused claim used as fact, or a qualification that was dropped.
 * Tests: youtube-shorts.test.ts.
 */
import { z } from "zod";
import type { BriefHandoff, HandoffClaim } from "@/lib/projects/research-files/handoff";

export const CreativeSchema = z.object({
  angle: z.string().min(1).max(2000),
  audience: z.string().min(1).max(1000),
  takeaway: z.string().min(1).max(1000),
  opening: z.string().min(1).max(2000),
  progression: z.string().min(1).max(4000),
  develop: z.array(z.string().min(1).max(500)).max(12).default([]),
  exclude: z.array(z.string().min(1).max(500)).max(12).default([]),
  education: z.string().max(2000).default(""),
  visual: z.array(z.string().min(1).max(500)).max(12).default([]),
  duration: z.string().min(1).max(400),
  brand: z.string().max(1000).default(""),
  qualifications: z.array(z.string().min(1).max(500)).max(24).default([]),
  decisions: z.array(z.string().min(1).max(500)).max(12).default([]),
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

export function parseCreative(raw: string): ShortsCreative {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("The YouTube Shorts brief was not a JSON object.");
  }
  const value: unknown = JSON.parse(raw.slice(start, end + 1));
  return CreativeSchema.parse(value);
}

function prose(creative: ShortsCreative): string {
  return [
    creative.angle,
    creative.audience,
    creative.takeaway,
    creative.opening,
    creative.progression,
    creative.education,
    creative.duration,
    creative.brand,
    ...creative.develop,
    ...creative.exclude,
    ...creative.visual,
  ].join("\n");
}

function durationProblem(duration: string): string | null {
  const minutes = duration.match(/(\d+(?:\.\d+)?)\s*minutes?/i);
  if (minutes && Number(minutes[1]) > 3) return "A YouTube Short cannot run longer than three minutes.";
  const seconds = duration.match(/(\d+(?:\.\d+)?)\s*seconds?/i);
  if (seconds && Number(seconds[1]) > 180) return "A YouTube Short cannot run longer than three minutes.";
  return null;
}

function uses(text: string, claim: string): boolean {
  const sentence = claim.trim();
  return sentence.length > 0 && text.includes(sentence);
}

/** Reasons the creative text cannot be stored. Empty means it may be saved. */
export function creativeProblems(creative: ShortsCreative, handoff: BriefHandoff): string[] {
  const problems: string[] = [];
  const length = durationProblem(creative.duration);
  if (length) problems.push(length);
  const body = prose(creative);
  const decisions = creative.decisions.join("\n");
  const qualifications = creative.qualifications.join("\n");
  for (const claim of handoff.claims) {
    if (claim.standing === "refused" && (uses(body, claim.text) || uses(decisions, claim.text))) {
      problems.push(`A refused claim is used as material: ${claim.text}`);
    }
    if (claim.standing === "undecided" && uses(body, claim.text)) {
      const flagged = uses(decisions, claim.text) && /authorization/i.test(decisions);
      if (!flagged) problems.push(`An undecided claim is used without an authorization flag: ${claim.text}`);
    }
    if (claim.standing === "allowed" && uses(body, claim.text)) {
      if (claim.attribution.trim() && !qualifications.includes(claim.attribution.trim())) {
        problems.push(`The qualification for “${claim.text}” dropped its attribution.`);
      }
      if (claim.support !== "direct" && !qualifications.toLowerCase().includes(claim.support)) {
        problems.push(`The qualification for “${claim.text}” dropped its ${claim.support} support.`);
      }
    }
  }
  return problems;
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
