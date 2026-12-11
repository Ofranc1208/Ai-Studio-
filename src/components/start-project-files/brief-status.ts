/**
 * Presentation helpers for the Master Content Brief workspace.
 * Read-only: they label the saved brief state and never change it.
 */
import type { BriefView } from "../research-brief";

const STATUS_LABEL: Record<string, string> = {
  pending_review: "Pending review",
  approved: "Approved",
  incomplete: "Incomplete",
  rejected: "Revision requested",
};

export function briefStatusLabel(shown: BriefView | null, researchBusy: "knowledge" | "pages" | null): string {
  if (researchBusy === "knowledge") return "Writing…";
  if (researchBusy === "pages") return "Reading pages…";
  if (!shown) return "Not started";
  return STATUS_LABEL[shown.status] ?? shown.status.replaceAll("_", " ");
}

/** The brief the existing view shows: a pending draft first, else the current brief. */
export function shownBrief(brief: BriefView | null, draft: BriefView | null): BriefView | null {
  return draft?.status === "pending_review" ? draft : brief;
}
