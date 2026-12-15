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

export function briefStatusLabel(shown: BriefView | null, researching: boolean): string {
  if (researching) return "Researching…";
  if (!shown) return "Not started";
  return STATUS_LABEL[shown.status] ?? shown.status.replaceAll("_", " ");
}

/** Approve is open only for a finished brief that is waiting, and only while nothing is being written. */
export function approvalOpen(status: string | undefined, researching: boolean): boolean {
  if (researching) return false;
  return status === "pending_review" || status === "rejected";
}

/** The brief the existing view shows: a pending draft first, else the current brief. */
export function shownBrief(brief: BriefView | null, draft: BriefView | null): BriefView | null {
  return draft?.status === "pending_review" ? draft : brief;
}
