/**
 * Server-side research status for Business Profiles UI.
 */
import { extractSectionD, RUNTIME_FACTS_HEADER, runtimeFactsFromSectionD } from "./parse";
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
      const facts = runtimeFactsFromSectionD(extractSectionD(source));
      sectionDPreview = facts ? `${RUNTIME_FACTS_HEADER}\n\n${facts}` : null;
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