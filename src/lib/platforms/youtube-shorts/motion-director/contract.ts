/**
 * Motion proposal contract.
 * Purpose: check a motion reply and refuse a final move that has no still and no voice duration.
 * Inputs: a JSON object and whether a still and a voice duration exist.
 * Outputs: the parsed proposal, or the reasons it cannot be stored.
 * Dependencies: zod.
 * Side effects: none.
 * Consumers: the motion plan.
 * Must not: import a movement file or approve one.
 * Tests: the cross-department Shorts fixture.
 */
import { z } from "zod";

const BeatId = z.string().regex(/^b[0-9]+$/);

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

export function parseMotionProposal(raw: string): MotionProposal {
  return MotionProposalSchema.parse(jsonObject(raw));
}

/** A final motion move is refused when the pass had no still and no voice duration. */
export function motionProblems(proposal: MotionProposal, ready: { still: boolean; voice: boolean }): string[] {
  if (ready.still && ready.voice) return [];
  return proposal.moves.filter((move) => move.final).map((move) => `Beat ${move.beatId} was marked final without a selected still and a voice duration.`);
}
