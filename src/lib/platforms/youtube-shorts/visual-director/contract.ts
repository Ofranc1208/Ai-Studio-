/**
 * Visual proposal contract.
 * Purpose: check a visual reply before it is stored as a proposal.
 * Inputs: a JSON object and the current shots.
 * Outputs: the parsed proposal, or the reasons it cannot be applied.
 * Dependencies: zod.
 * Side effects: none.
 * Consumers: the visual plan.
 * Must not: write project.shots by itself or parse a spoken story.
 * Tests: the cross-department Shorts fixture.
 */
import { z } from "zod";

const BeatId = z.string().regex(/^b[0-9]+$/);
const ShotId = z.string().regex(/^s[0-9]+$/);
const Need = z.enum(["none", "reuse", "review", "adapt", "create"]);

const PictureSchema = z.object({
  beatId: BeatId,
  shotIds: z.array(ShotId).min(1).max(12),
  intent: z.string().min(1).max(300),
  framing: z.string().min(1).max(300),
  stillOrMotion: z.enum(["still", "motion"]),
  continuity: z.string().max(300).default(""),
  person: z.string().max(300).default(""),
  place: z.string().max(300).default(""),
  wardrobe: z.string().max(300).default(""),
  object: z.string().max(300).default(""),
  personNeed: Need.default("none"),
  placeNeed: Need.default("none"),
  wardrobeNeed: Need.default("none"),
  objectNeed: Need.default("none"),
  needsCompanyReference: z.boolean().default(false),
}).strict();

export const VisualProposalSchema = z.object({
  pictures: z.array(PictureSchema).max(40),
}).strict();

export type VisualProposal = z.infer<typeof VisualProposalSchema>;

export type CoverageShot = {
  id: string;
  beat: string;
  notes: string;
  selectedTakeId: string | null;
  approval: { status: string };
};

const RESOURCE_KINDS = [
  ["person", "person", "personNeed"],
  ["place", "place", "placeNeed"],
  ["wardrobe", "wardrobe", "wardrobeNeed"],
  ["object", "object", "objectNeed"],
] as const;

/** The note written onto each shot a picture covers. One picture, one note. */
export function pictureNote(picture: VisualProposal["pictures"][number]): string {
  return `${picture.intent} ${picture.framing}`.trim();
}

function jsonObject(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The reply was not a JSON object.");
  return JSON.parse(raw.slice(start, end + 1));
}

export function parseVisualProposal(raw: string): VisualProposal {
  return VisualProposalSchema.parse(jsonObject(raw));
}

/** Complete coverage, one picture per shot, and no silent replacement of an approved take. */
export function visualProblems(proposal: VisualProposal, shots: CoverageShot[]): string[] {
  const problems: string[] = [];
  const named = new Map<string, number>();
  for (const picture of proposal.pictures) {
    const local = new Set<string>();
    for (const id of picture.shotIds) {
      if (local.has(id)) problems.push(`${id} is named twice on one picture.`);
      local.add(id);
      named.set(id, (named.get(id) ?? 0) + 1);
      const shot = shots.find((item) => item.id === id);
      if (!shot) problems.push(`${id} is not on the timeline.`);
      else if (shot.beat !== picture.beatId) problems.push(`${id} belongs to ${shot.beat}, not ${picture.beatId}.`);
    }
    for (const [label, textKey, needKey] of RESOURCE_KINDS) {
      const text = picture[textKey].trim();
      const need = picture[needKey];
      if (text && need === "none") problems.push(`${picture.beatId} describes a ${label} and does not say whether to reuse, review, adapt, or create it.`);
      if (!text && need !== "none") problems.push(`${picture.beatId} asks to ${need} a ${label} without describing it.`);
    }
  }
  for (const [id, count] of named) {
    if (count > 1) problems.push(`${id} is covered by more than one picture.`);
  }
  for (const shot of shots) {
    if (!named.has(shot.id)) problems.push(`${shot.id} has no picture.`);
  }
  for (const shot of shots) {
    if (!shot.selectedTakeId || shot.approval.status !== "approved") continue;
    const picture = proposal.pictures.find((item) => item.shotIds.includes(shot.id));
    if (picture && shot.notes !== pictureNote(picture)) {
      problems.push(`${shot.id} has an approved selected take. The new picture would replace it.`);
    }
  }
  return problems;
}
