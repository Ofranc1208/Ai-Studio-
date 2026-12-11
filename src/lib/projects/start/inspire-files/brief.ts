/**
 * Inspire brief. Company card first, then one assignment, a short craft note, and factual safeguards.
 * The long creative-judgment reference in Protocol 05 is not loaded.
 */
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge";
import { inspireHistoryBlock } from "@/lib/brands/used-topics";
import { readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { loadSharedCreativeJudgment } from "../discover-files/brief";

const ASSIGNMENT = `ASSIGNMENT
Understand this company and its creative universe. Apply professional storytelling knowledge. Exercise creative judgment. Write one fascinating, entertaining original story whose subject comes from the creative mission above: its core subjects by default, or a broader subject that teaches something real.

A fascinating fact may be the whole piece. Choose the shape. An explanation wearing a scene, superficial trivia, a predictable lecture, a weak discovery and a generic story are failures. Fictional people are allowed. Invented history, quotations, studies, and mechanisms are not.

Reply with JSON only:
{"concept":"the story concept"}

About 200–350 words when the story needs that room. Do not pad to a count. You may think internally; do not output reasoning.`;

export async function loadInspireBrief(brandId: string, brandIdentityText: string): Promise<string> {
  const craft = await loadSharedCreativeJudgment();
  const editorial = brandId ? await readBrandTopicEditorial(brandId) : "";
  const knowledge = brandId ? await approvedKnowledgeBlock(brandId) : null;
  return [
    brandIdentityText.trim() ? `BRAND IDENTITY\n${brandIdentityText.trim()}` : "",
    editorial.trim() ? `BRAND TOPIC EDITORIAL (the creative mission)\n${editorial.trim()}` : "",
    ASSIGNMENT,
    craft,
    knowledge?.trim() ?? "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function inspireUserMessage(brandName: string, brandId: string, direction = ""): Promise<string> {
  const history = await inspireHistoryBlock(brandId);
  const steer = direction.trim();
  return `Brand: ${brandName}

${steer ? `OWNER DIRECTION (guidance for this story; not the story itself; do not copy it as the narrative):\n${steer}\n\n` : ""}${history}

Task: Write one story.`;
}
