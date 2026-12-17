/**
 * Visual proposal contract.
 * Purpose: check a visual reply before it is stored as a proposal.
 * Inputs: a JSON object.
 * Outputs: the parsed proposal.
 * Dependencies: zod.
 * Side effects: none.
 * Consumers: the visual plan.
 * Must not: write project.shots by itself or parse a spoken story.
 * Tests: the cross-department Shorts fixture.
 */
import { z } from "zod";

const BeatId = z.string().regex(/^b[0-9]+$/);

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

function jsonObject(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The reply was not a JSON object.");
  return JSON.parse(raw.slice(start, end + 1));
}

export function parseVisualProposal(raw: string): VisualProposal {
  return VisualProposalSchema.parse(jsonObject(raw));
}
