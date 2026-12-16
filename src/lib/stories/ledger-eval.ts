/**
 * Rebuild Sol's EvalResult from a creative-studio.jsonl evaluate row (no model call).
 */
import type { Criterion, EvalResult, TopicId, TopicScore } from "@/lib/projects/start/evaluate-files/contract";
import { explanationFor, pickRecommendation } from "@/lib/projects/start/evaluate-files/scoring";

const CRITERIA: Criterion[] = ["curiosity", "audience", "engagement", "novelty", "value", "brand"];

export type LedgerEvalSheetRow = {
  id: TopicId;
  topic: string;
  scores: Record<Criterion, number>;
  notes: Partial<Record<Criterion, string>>;
  eligible: boolean;
  overall: number;
  credibilityNote: string;
  assessment?: string;
};

export function evalResultFromLedgerSheet(
  topics: [string, string, string],
  sheet: LedgerEvalSheetRow[],
  opts: { recommendedId?: TopicId | null; protocolSha256?: string; model?: string; comparison?: string },
): EvalResult | null {
  const byId = new Map(sheet.map((row) => [row.id, row]));
  const rows: TopicScore[] = (["01", "02", "03"] as const).map((id, index) => {
    const row = byId.get(id);
    if (!row) return unevaluated(topics[index]!, id);
    return {
      id,
      topic: row.topic || topics[index]!,
      evaluated: true,
      scores: { ...row.scores },
      overall: row.overall ?? null,
      eligible: row.eligible,
      credibilityNote: row.credibilityNote.trim(),
      assessment: (row.assessment ?? "").trim(),
      notes: CRITERIA.reduce((acc, key) => {
        acc[key] = (row.notes[key] ?? "").trim();
        return acc;
      }, {} as Record<Criterion, string>),
    };
  });
  const recommendedId = opts.recommendedId ?? pickRecommendation(rows);
  const winner = recommendedId ? rows.find((row) => row.id === recommendedId) : undefined;
  const explanation =
    explanationFor(rows, recommendedId)
    ?? (winner?.overall != null
      ? `Sol recommends title ${recommendedId} (${winner.overall.toFixed(0)} overall). ${winner.credibilityNote}`.trim()
      : "Evaluation recovered from the local ledger.");
  return {
    topics: rows,
    recommendedId,
    explanation,
    modelComparison: opts.comparison?.trim() ?? "",
    source: "model",
    protocolSha256: opts.protocolSha256,
    model: opts.model,
  };
}

function unevaluated(topic: string, id: TopicId): TopicScore {
  return {
    id,
    topic,
    evaluated: false,
    scores: null,
    overall: null,
    eligible: null,
    credibilityNote: "",
    assessment: "",
    notes: { curiosity: "", audience: "", engagement: "", novelty: "", value: "", brand: "" },
  };
}