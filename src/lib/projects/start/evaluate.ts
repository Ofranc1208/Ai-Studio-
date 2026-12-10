/**
 * Sol, the topic evaluator.
 * Owns the one evaluation call and the result returned to the API.
 * Inputs: source, brand, and three existing topics. Output: a completed score sheet or a classified failure that keeps the original wording.
 * Dependencies: evaluate-files/brief.ts, contract.ts, scoring.ts, directorLlm("topicEval"), failure.ts.
 * Side effects: one model call when the model is configured. Reads the protocol, brand editorial, and topic history through the brief.
 * Consumers: POST /api/projects/evaluate, start.ts, start-project.tsx.
 * Must not generate or rewrite topics, import discover.ts, or make a second model call.
 * Tests: evaluate.test.ts.
 * A failure here is a Sol brief, budget, provider, or score-sheet problem. A Luna failure starts in discover.ts.
 */
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { assembleEvalBrief } from "./evaluate-files/brief";
import { DEFAULT_COMPANY_TOPIC_ASSIGNMENT, resolveExploreSource } from "./explore-source";
import { unevaluatedTopics, type EvalResult } from "./evaluate-files/contract";
import { scoreTopics } from "./evaluate-files/scoring";
import { classifyCreativeFailure } from "./failure";

export { CRITERIA, type Criterion, type EvalResult, type TopicScore } from "./evaluate-files/contract";
export { explanationFor, pickRecommendation, scoreTopics, weightedOverall, WEIGHTS } from "./evaluate-files/scoring";

function failed(
  topics: [string, string, string],
  source: "off" | "error",
  reason: NonNullable<EvalResult["reason"]>,
  note: string,
  extra?: { model?: string; protocolSha256?: string },
): EvalResult {
  return {
    topics: unevaluatedTopics(topics),
    recommendedId: null,
    explanation: note,
    modelComparison: "",
    source,
    reason,
    note,
    ...extra,
  };
}

/** One Sol call. Topics are passed through unchanged. */
export async function evaluateTopics(input: {
  idea: string;
  brandName: string;
  brandId: string;
  brandIdentityText: string;
  topics: [string, string, string];
  chat?: Chat;
}): Promise<EvalResult> {
  const topics = input.topics;
  const knowledge = input.brandId ? await approvedKnowledgeBlock(input.brandId) : null;
  const idea = resolveExploreSource(input.idea, knowledge ? DEFAULT_COMPANY_TOPIC_ASSIGNMENT : null);
  const llm = directorLlm("topicEval");
  const ask = input.chat ?? (llm ? chatFor(llm, "topicEval", { studio: "topicEval" }) : null);
  if (!ask) return failed(topics, "off", "off", "Topic evaluation needs the evaluation model, which is switched off.");
  let protocolSha256: string | undefined;
  try {
    const brief = await assembleEvalBrief({ ...input, idea });
    protocolSha256 = brief.protocolSha256;
    const scored = scoreTopics(topics, await ask(brief.system, brief.user));
    if (!scored) {
      return failed(topics, "error", "invalid", "The evaluation model returned a score sheet that failed validation.", { model: llm?.model, protocolSha256 });
    }
    return { ...scored, source: "model", model: llm?.model, protocolSha256 };
  } catch (error) {
    const failure = classifyCreativeFailure(error);
    return failed(topics, "error", failure.reason, failure.note, { model: llm?.model, protocolSha256 });
  }
}
