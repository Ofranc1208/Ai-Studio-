/**
 * One bounded loader for approved Section D across creative jobs.
 */
import { RUNTIME_FACTS_HEADER, runtimeFactsFromSectionD, safeguardsFromSectionD } from "./parse";
import { approvedKnowledgeSectionD } from "./store";

/** Owner-confirmed and official facts for prompts. Null when none qualify. Creative mission lives in topic editorial. */
export async function approvedKnowledgeBlock(brandId: string): Promise<string | null> {
  if (!brandId.trim()) return null;
  const sectionD = await approvedKnowledgeSectionD(brandId);
  if (!sectionD) return null;
  const body = runtimeFactsFromSectionD(sectionD);
  if (!body) return null;
  return `${RUNTIME_FACTS_HEADER}\n\n${body}`;
}

/** Approved D.7 restrictions for the Master Brief. Null when none are owner-confirmed or official. */
export async function approvedSafeguardsBlock(brandId: string): Promise<string | null> {
  if (!brandId.trim()) return null;
  const sectionD = await approvedKnowledgeSectionD(brandId);
  if (!sectionD) return null;
  const body = safeguardsFromSectionD(sectionD);
  return body.trim() || null;
}