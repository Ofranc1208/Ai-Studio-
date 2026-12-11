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
import { usedTopicsForBrand } from "@/lib/brands/used-topics";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { exploreUserMessage, loadTopicBrief } from "./discover-files/brief";
import { parseExplore, type ExploreResult } from "./discover-files/contract";
import { resolveExploreSource } from "./explore-source";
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
): Promise<ExploreResult & { prompt?: { system: string; user: string } }> {
  const text = resolveExploreSource(idea);
  const llm = directorLlm("topics");
  const ask = chat ?? (llm ? chatFor(llm, "topics", { studio: "topics" }) : null);
  if (!ask) return failed("off", "Story titles need the topics model, which is switched off. Try again when it is enabled.");
  try {
    const system = await loadTopicBrief(brandId, brandIdentityText);
    const used = await usedTopicsForBrand(brandId);
    const user = exploreUserMessage(brandName, used, text);
    const parsed = parseExplore(await ask(system, user));
    if (!parsed) return failed("invalid", "The topics model did not return three usable titles. Try again.");
    parsed.model = llm?.model;
    return { ...parsed, prompt: { system, user } };
  } catch (error) {
    const failure = classifyCreativeFailure(error);
    return failed(failure.reason, failure.note);
  }
}
