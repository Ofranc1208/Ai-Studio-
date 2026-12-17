/**
 * Spoken-story, visual, and motion proposals for YouTube Shorts.
 * Purpose: check a model reply before it can be stored.
 * Inputs: a JSON object from Luna, or an offline fixture.
 * Outputs: a parsed proposal, or the reasons it cannot be stored.
 * Dependencies: zod.
 * Side effects: none.
 * Consumers: the Shorts story route, when that route is wired.
 * Must not: write project.shots, approve a mock, or treat a proposal as the shot record.
 * Tests: proposals.test.ts.
 */
import { z } from "zod";

const LineId = z.string().regex(/^l[0-9]+$/);
const BeatId = z.string().regex(/^b[0-9]+$/);

export const STORY_TECHNIQUES = [
  "problem-reframe",
  "discovery",
  "myth-clarification",
  "decision-guide",
  "expectation-context",
  "continuous",
] as const;

export const SpokenStorySchema = z.object({
  technique: z.enum(STORY_TECHNIQUES),
  durationS: z.number().positive().max(180),
  lines: z.array(z.object({
    id: LineId,
    narration: z.string().min(1).max(500),
    authorizationIds: z.array(z.string()).default([]),
  })).min(1).max(40),
  beats: z.array(z.object({
    id: BeatId,
    purpose: z.string().min(1).max(200),
    change: z.string().max(200).default(""),
    question: z.string().max(200).default(""),
    reveal: z.string().max(200).default(""),
    withhold: z.string().max(200).default(""),
    lineIds: z.array(LineId).min(1),
  })).min(1).max(20),
});

export type SpokenStoryProposal = z.infer<typeof SpokenStorySchema>;

export const VisualProposalSchema = z.object({
  pictures: z.array(z.object({
    beatId: BeatId,
    intent: z.string().min(1).max(300),
    stillOrMotion: z.enum(["still", "motion"]),
    person: z.string().max(120).default(""),
    place: z.string().max(120).default(""),
    wardrobe: z.string().max(120).default(""),
    object: z.string().max(120).default(""),
    needsCompanyReference: z.boolean().default(false),
  })).max(40),
});

export type VisualProposal = z.infer<typeof VisualProposalSchema>;

export const MOTION_PATTERNS = [
  "talk-to-camera",
  "walk",
  "walk-and-talk",
  "seated",
  "hold-product",
  "point-at-screen",
  "tablet",
  "phone",
  "website",
  "consultation",
  "two-people",
  "interview",
  "hold-still",
] as const;

export const MotionProposalSchema = z.object({
  moves: z.array(z.object({
    beatId: BeatId,
    pattern: z.enum(MOTION_PATTERNS),
    motionId: z.string().max(80).default(""),
    final: z.boolean(),
    note: z.string().min(1).max(300),
  })).max(40),
});

export type MotionProposal = z.infer<typeof MotionProposalSchema>;

function jsonObject(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The reply was not a JSON object.");
  return JSON.parse(raw.slice(start, end + 1));
}

export function parseSpokenStory(raw: string): SpokenStoryProposal {
  return SpokenStorySchema.parse(jsonObject(raw));
}

export function parseVisualProposal(raw: string): VisualProposal {
  return VisualProposalSchema.parse(jsonObject(raw));
}

export function parseMotionProposal(raw: string): MotionProposal {
  return MotionProposalSchema.parse(jsonObject(raw));
}

/** A story that cites a claim the handoff did not allow, or that leaves a beat without its lines. */
export function storyProblems(story: SpokenStoryProposal, allowedAuthorizationIds: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  const lineIds = new Set(story.lines.map((line) => line.id));
  if (lineIds.size !== story.lines.length) problems.push("Two spoken lines use the same id.");
  for (const line of story.lines) {
    for (const id of line.authorizationIds) {
      if (!allowedAuthorizationIds.has(id)) problems.push(`Line ${line.id} cites a claim that is not allowed.`);
    }
  }
  const beatIds = new Set(story.beats.map((beat) => beat.id));
  if (beatIds.size !== story.beats.length) problems.push("Two beats use the same id.");
  for (const beat of story.beats) {
    if (beat.lineIds.some((id) => !lineIds.has(id))) problems.push(`Beat ${beat.id} names a line that was not written.`);
  }
  return problems;
}

/** A final motion move is refused when the pass had no still and no voice duration. */
export function motionProblems(proposal: MotionProposal, ready: { still: boolean; voice: boolean }): string[] {
  if (ready.still && ready.voice) return [];
  return proposal.moves.filter((move) => move.final).map((move) => `Beat ${move.beatId} was marked final without a selected still and a voice duration.`);
}
