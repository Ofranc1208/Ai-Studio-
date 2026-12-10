/**
 * One bounded loader for approved Section D across creative jobs.
 */
import { boundedKnowledgeText, KNOWLEDGE_PREAMBLE } from "./parse";
import { approvedKnowledgeSectionD } from "./store";

/** Approved AI-ready knowledge for prompts. Null when none is active. */
export async function approvedKnowledgeBlock(brandId: string): Promise<string | null> {
  if (!brandId.trim()) return null;
  const sectionD = await approvedKnowledgeSectionD(brandId);
  if (!sectionD) return null;
  const body = boundedKnowledgeText(sectionD);
  return `${KNOWLEDGE_PREAMBLE}\n\n${body}`;
}