/**
 * Sol response contract.
 * Owns the score-sheet types, the Zod schema, and JSON parsing.
 * Inputs: the model's raw text. Output: three parsed rows, or null when the sheet is unusable.
 * Dependencies: zod.
 * Side effects: none. Does not score, recommend, or call a model.
 * Consumers: scoring.ts, evaluate.ts.
 * Must not invent scores for a sheet that failed validation.
 * Tests: evaluate.test.ts.
 */
import { z } from "zod/v4";

export const CRITERIA = ["curiosity", "audience", "engagement", "novelty", "value", "brand"] as const;
export type Criterion = (typeof CRITERIA)[number];
export type TopicId = "01" | "02" | "03";

const Score = z.number().int().min(0).max(5);
const Note = z.string().trim().min(1);

export const EvalRow = z.object({
  id: z.enum(["01", "02", "03"]),
  curiosity: Score,
  audience: Score,
  engagement: Score,
  novelty: Score,
  value: Score,
  brand: Score,
  eligible: z.boolean(),
  credibilityNote: Note,
  assessment: Note,
  curiosityNote: Note,
  audienceNote: Note,
  engagementNote: Note,
  noveltyNote: Note,
  valueNote: Note,
  brandNote: Note,
});

export const EvalSchema = z.object({
  evaluations: z.array(EvalRow).length(3),
  comparison: z.string().trim().min(1),
});

export type ParsedEval = z.infer<typeof EvalSchema>;

export type TopicScore = {
  id: TopicId;
  topic: string;
  /** False when Sol did not complete a score sheet. Scores are then null, not zero. */
  evaluated: boolean;
  scores: Record<Criterion, number> | null;
  overall: number | null;
  eligible: boolean | null;
  credibilityNote: string;
  assessment: string;
  notes: Record<Criterion, string>;
};

export type EvalFailureReason = "off" | "config" | "knowledge" | "budget" | "provider" | "invalid" | "internal";

export type EvalResult = {
  topics: TopicScore[];
  recommendedId: TopicId | null;
  explanation: string;
  modelComparison: string;
  source: "model" | "off" | "error";
  reason?: EvalFailureReason;
  model?: string;
  /** Full SHA-256 of the system message that was sent. */
  protocolSha256?: string;
  note?: string;
};

const EMPTY_NOTES: Record<Criterion, string> = {
  curiosity: "",
  audience: "",
  engagement: "",
  novelty: "",
  value: "",
  brand: "",
};

/** Original topic wording, with no editorial marks. */
export function unevaluatedTopics(topics: [string, string, string]): TopicScore[] {
  return (["01", "02", "03"] as const).map((id, i) => ({
    id,
    topic: topics[i]!,
    evaluated: false,
    scores: null,
    overall: null,
    eligible: null,
    credibilityNote: "",
    assessment: "",
    notes: { ...EMPTY_NOTES },
  }));
}

/** The first JSON object in the reply, or null when it is not a complete sheet. */
export function parseEvalSheet(raw: string): ParsedEval | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = EvalSchema.safeParse(JSON.parse(match[0]) as unknown);
    if (!parsed.success) return null;
    const ids = new Set(parsed.data.evaluations.map((row) => row.id));
    if (ids.size !== 3) return null;
    return parsed.data;
  } catch {
    return null;
  }
}
