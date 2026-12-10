/**
 * Luna, the topic generator.
 * Owns the one topic-generation call.
 * Inputs: owner source, brand name, brand id, and brand identity text. Output: exactly three topic strings, or a classified failure.
 * Dependencies: discover-files/brief.ts, discover-files/contract.ts, usedTopicsForBrand, directorLlm("topics"), failure.ts.
 * Side effects: one model call when the model is configured. Reads methodology and brand history through the brief.
 * Consumers: POST /api/projects/explore, start.ts, start-project.tsx.
 * Must not evaluate topics, import evaluate.ts, or accept an alternate protocol.
 * Tests: discover.test.ts.
 * A failure here is a Luna brief, budget, provider, or three-topic contract problem. A Sol failure starts in evaluate.ts.
 */
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge";
import { usedTopicsForBrand } from "@/lib/brands/used-topics";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { exploreUserMessage, loadTopicBrief } from "./discover-files/brief";
import { parseExplore, type ExploreResult } from "./discover-files/contract";
import { DEFAULT_COMPANY_TOPIC_ASSIGNMENT, resolveExploreSource } from "./explore-source";
import { classifyCreativeFailure } from "./failure";

export { loadSharedCreativeJudgment, loadTopicBrief, loadUniversalTopicGuide } from "./discover-files/brief";
export { distinctTopics, parseExplore, tooSimilar, TOPIC_MAX, TOPIC_MIN } from "./discover-files/contract";
export type { ExploreResult } from "./discover-files/contract";

function failed(reason: NonNullable<ExploreResult["reason"]>, note: string): ExploreResult {
  return { topics: [], source: reason === "off" ? "off" : "error", reason, note };
}

export async function exploreTopic(
  idea: string,
  brandName: string,
  brandId: string,
  brandIdentityText = "",
  chat?: Chat,
): Promise<ExploreResult> {
  const knowledge = brandId ? await approvedKnowledgeBlock(brandId) : null;
  const text = resolveExploreSource(idea, knowledge ? DEFAULT_COMPANY_TOPIC_ASSIGNMENT : null);
  const llm = directorLlm("topics");
  const ask = chat ?? (llm ? chatFor(llm, "topics", { studio: "topics" }) : null);
  if (!ask) return failed("off", "Topic ideas need the topics model, which is switched off. Try again when it is enabled.");
  try {
    const system = await loadTopicBrief(brandId, brandIdentityText);
    const used = await usedTopicsForBrand(brandId);
    const parsed = parseExplore(await ask(system, exploreUserMessage(brandName, used, text)));
    if (!parsed) return failed("invalid", "The topics model did not return three usable topic ideas. Try again.");
    parsed.model = llm?.model;
    return parsed;
  } catch (error) {
    const failure = classifyCreativeFailure(error);
    return failed(failure.reason, failure.note);
  }
}
