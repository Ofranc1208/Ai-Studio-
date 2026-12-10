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
  const transport = `You are the creative director for this company. Write one engaging story concept the owner can edit, then explore as headlines.

Write the story itself. Do not write a headline, a screenplay, a shot list, or instructions for another model.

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

Task: Write one fresh story concept with enough substance for several different headlines. Leave the premise of the recent suggestions and the confirmed work. A recent suggestion is not a banned subject. Confirmed and completed work should not be paraphrased.`;
}