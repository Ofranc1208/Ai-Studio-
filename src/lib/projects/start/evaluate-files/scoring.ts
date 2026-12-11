/**
 * Deterministic Sol scoring.
 * Owns weights, the 0–100 total, eligibility, the recommendation, and the displayed explanation.
 * Inputs: a parsed score sheet and the original topic strings. Output: the recommendation result, or null when an assessment contradicts it.
 * Dependencies: contract.ts.
 * Side effects: none. Does not call a model or read knowledge files.
 * Consumers: evaluate.ts.
 * Must not let the model's comparison choose the winner, and must not append that comparison when nothing qualifies.
 * Tests: evaluate.test.ts.
 */
import { CRITERIA, parseEvalSheet, type Criterion, type EvalResult, type TopicId, type TopicScore } from "./contract";

/** Editorial weights (percent). Not a measured performance model. */
export const WEIGHTS: Record<Criterion, number> = {
  curiosity: 20,
  audience: 20,
  engagement: 15,
  novelty: 10,
  value: 10,
  brand: 25,
};

/** Deterministic 0–100 score from 0–5 criterion marks. */
export function weightedOverall(scores: Record<Criterion, number>): number {
  let sum = 0;
  for (const key of CRITERIA) sum += (scores[key] / 5) * WEIGHTS[key];
  return Math.round(sum * 10) / 10;
}

/**
 * Eligible topics only. Highest overall, then curiosity, then audience, then earlier id.
 * Null when none are eligible.
 */
export function pickRecommendation(rows: TopicScore[]): TopicId | null {
  const eligible = rows.filter((row) => row.eligible && row.scores);
  if (!eligible.length) return null;
  eligible.sort((a, b) => {
    const as = a.scores!;
    const bs = b.scores!;
    return (b.overall ?? 0) - (a.overall ?? 0) || bs.curiosity - as.curiosity || bs.audience - as.audience || a.id.localeCompare(b.id);
  });
  return eligible[0]!.id;
}

/** An assessment that names a different topic as the winner. */
export function endorsedOther(text: string, ownId: TopicId): TopicId | null {
  const patterns = [
    /\b(01|02|03)\b[^.]{0,80}\b(?:is the strongest|ranks first|is the winner|should be recommended)\b/i,
    /\b(?:recommend|choose)\s+(01|02|03)\b/i,
    /\b(?:the strongest|the winner)\s+(?:is|remains)\s+(01|02|03)\b/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const id = match?.[1] as TopicId | undefined;
    if (id && id !== ownId) return id;
  }
  return null;
}

/** The sentence shown for the calculated winner. Comparison text is not included. */
export function explanationFor(rows: TopicScore[], recommendedId: TopicId | null): string | null {
  if (!recommendedId) {
    const notes = rows.map((row) => row.credibilityNote.trim()).filter(Boolean);
    const lead = "None of the three titles qualified.";
    return notes.length ? `${lead} ${notes.join(" ")}` : lead;
  }
  const winner = rows.find((row) => row.id === recommendedId);
  const own = winner?.assessment.trim() ?? "";
  if (!own || endorsedOther(own, recommendedId)) return null;
  return own;
}

export function scoreTopics(topics: [string, string, string], raw: string): Omit<EvalResult, "source" | "model" | "protocolSha256" | "note" | "reason"> | null {
  const parsed = parseEvalSheet(raw);
  if (!parsed) return null;
  const byId = new Map(parsed.evaluations.map((row) => [row.id, row]));
  // Company fit is judged once for the story: every title carries the lowest brand mark Sol gave.
  const storyBrand = Math.min(...parsed.evaluations.map((row) => row.brand));
  const rows: TopicScore[] = (["01", "02", "03"] as const).map((id, index) => {
    const row = byId.get(id)!;
    const scores = {
      curiosity: row.curiosity,
      audience: row.audience,
      engagement: row.engagement,
      novelty: row.novelty,
      value: row.value,
      brand: storyBrand,
    };
    return {
      id,
      topic: topics[index]!,
      evaluated: true,
      scores,
      overall: weightedOverall(scores),
      eligible: row.eligible && storyBrand >= 3,
      credibilityNote: row.credibilityNote.trim(),
      assessment: row.assessment.trim(),
      notes: {
        curiosity: row.curiosityNote.trim(),
        audience: row.audienceNote.trim(),
        engagement: row.engagementNote.trim(),
        novelty: row.noveltyNote.trim(),
        value: row.valueNote.trim(),
        brand: row.brandNote.trim(),
      },
    };
  });
  for (const row of rows) {
    if (endorsedOther(row.assessment, row.id)) return null;
  }
  const recommendedId = pickRecommendation(rows);
  const explanation = explanationFor(rows, recommendedId);
  if (!explanation) return null;
  return { topics: rows, recommendedId, explanation, modelComparison: parsed.comparison.trim() };
}
