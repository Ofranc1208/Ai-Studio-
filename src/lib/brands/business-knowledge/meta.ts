/**
 * Server-side research status for Business Profiles UI.
 */
import { boundedKnowledgeText, extractSectionD, KNOWLEDGE_PREAMBLE } from "./parse";
import { readApprovedResearch, readPendingResearch, readPreviousResearch } from "./store";
import type { BrandProfile } from "../brands";

export type BusinessResearchMeta = {
  status: string;
  hasPending: boolean;
  hasApproved: boolean;
  hasPrevious: boolean;
  sectionDPreview: string | null;
  approvedAt: string | null;
};

export async function businessResearchMeta(profile: BrandProfile): Promise<BusinessResearchMeta> {
  const pending = await readPendingResearch(profile.id);
  const approved = await readApprovedResearch(profile.id);
  const previous = await readPreviousResearch(profile.id);
  let sectionDPreview: string | null = null;
  const source = pending ?? approved;
  if (source) {
    try {
      sectionDPreview = `${KNOWLEDGE_PREAMBLE}\n\n${boundedKnowledgeText(extractSectionD(source))}`;
    } catch {
      sectionDPreview = null;
    }
  }
  return {
    status: profile.businessResearch?.status ?? "none",
    hasPending: Boolean(pending),
    hasApproved: Boolean(approved),
    hasPrevious: Boolean(previous?.trim()),
    sectionDPreview,
    approvedAt: profile.businessResearch?.approvedAt ?? null,
  };
}