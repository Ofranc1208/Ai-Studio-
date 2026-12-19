/**
 * Spoken-story contract for the Head of Story.
 * Purpose: check a model reply before it can be stored.
 * Inputs: a JSON object from the spoken-story call, or an offline fixture.
 * Outputs: a parsed story, or the reasons it cannot be stored.
 * Dependencies: zod.
 * Side effects: none.
 * Consumers: the spoken-story call.
 * Must not: write shots, approve a mock, or load a visual or motion contract.
 * Tests: independence.test.ts.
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
  durationS: z.number().int().min(1).max(50),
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

function jsonObject(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The reply was not a JSON object.");
  return JSON.parse(raw.slice(start, end + 1));
}

export function parseSpokenStory(raw: string): SpokenStoryProposal {
  return SpokenStorySchema.parse(jsonObject(raw));
}

/** A story that cites a claim the handoff did not allow, speaks a refused sentence, or leaves a beat without its lines. */
export function storyProblems(story: SpokenStoryProposal, allowedAuthorizationIds: ReadonlySet<string>, refusedTexts: readonly string[] = []): string[] {
  const problems: string[] = [];
  const lineIds = new Set(story.lines.map((line) => line.id));
  if (lineIds.size !== story.lines.length) problems.push("Two spoken lines use the same id.");
  for (const line of story.lines) {
    const spoken = line.narration.toLowerCase();
    const refused = refusedTexts.find((text) => text.trim() && spoken.includes(text.trim().toLowerCase()));
    if (refused) problems.push(`Line ${line.id} speaks a refused claim.`);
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
