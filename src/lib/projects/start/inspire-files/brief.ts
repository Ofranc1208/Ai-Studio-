/**
 * Inspire me brief — one optional creative direction using Protocol 05 (same layers as explore).
 */
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge";
import { inspireHistoryBlock } from "@/lib/brands/used-topics";
import { readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { loadSharedCreativeJudgment } from "../discover-files/brief";

export async function loadInspireBrief(brandId: string, brandIdentityText: string): Promise<string> {
  const universal = await loadSharedCreativeJudgment();
  const editorial = brandId ? await readBrandTopicEditorial(brandId) : "";
  const knowledge = brandId ? await approvedKnowledgeBlock(brandId) : null;
  const transport = `Understand this company, apply the writing knowledge below, and write one story. It must be worth producing on its own, even if no title is ever written. A fascinating fact, a short story, or an unconventional shape may be the whole piece. Characters, conflict, a deadline, a lesson, and a traditional beginning, middle, and end are not required. Use humor, scientific discovery, history, mystery, human experience, intellectual wonder, or another approach that serves this idea. Do not write a headline, a list of discoveries, or an explanation with a decorative scene. Superficial trivia, a predictable lecture, a weak discovery, forced commercial relevance, and a generic story are failures. Fictional people are allowed. Invented history, quotations, studies, and mechanisms are not.

Trusted rules override brand preferences when they conflict on factual integrity or task boundaries.

Reply with JSON only:
{"concept":"the story concept"}

About 200–350 words when the story needs that room. Do not pad to a count. You may think internally; do not output reasoning.`;
  return [
    transport,
    universal,
    brandIdentityText.trim() ? `BRAND IDENTITY\n${brandIdentityText.trim()}` : "",
    editorial.trim() ? `BRAND TOPIC EDITORIAL\n${editorial.trim()}` : "",
    knowledge?.trim() ? `APPROVED BUSINESS KNOWLEDGE\n${knowledge.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function inspireUserMessage(brandName: string, brandId: string): Promise<string> {
  const history = await inspireHistoryBlock(brandId);
  return `Brand: ${brandName}

PRIOR CREATIVE WORK FOR THIS BRAND
${history}

Task: Write one story worth producing on its own. Read the prior work for repeated subjects, discoveries, perspectives, and narrative approaches — not only repeated sentences. A new wording of the same territory is not a new story. Leave a comfortable territory the recent work already used, unless it is genuinely the fresh opportunity. Familiar territories stay available. A recent suggestion is not a banned subject. Confirmed and completed work should not be paraphrased.`;
}