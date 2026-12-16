/**
 * Freshness of a saved YouTube Shorts brief.
 * Purpose: mark a brief stale when the Master Brief, the methodology, or a claim decision changes, and block publication when an allowed claim was revoked.
 * Inputs: the project id.
 * Outputs: the current brief, updated on disk when its status changed. The creative text is kept.
 * Dependencies: the Shorts context and the brief store.
 * Side effects: one in-place write when the status changes.
 * Consumers: read, edit, and review.
 * Must not: delete the brief, call a model, or leave a revoked claim marked approved.
 * Tests: youtube-shorts.test.ts.
 */
import { shortsContext } from "./context";
import type { ShortsBrief } from "./contract";
import { readShortsBrief, replaceShortsBrief } from "./store";

export async function refreshShortsBrief(projectId: string, at = new Date().toISOString()): Promise<ShortsBrief | null> {
  const current = await readShortsBrief(projectId);
  if (!current) return null;
  const pack = await shortsContext(projectId);
  let status = current.status;
  let publicationBlocked = false;
  let blockReason = "";
  if (!pack || pack.parentSha256 !== current.parentSha256 || pack.methodologySha256 !== current.methodologySha256 || pack.authorizationSha256 !== current.authorizationSha256) {
    status = "stale";
  }
  if (pack) {
    for (const allowed of current.facts.allowed) {
      const now = pack.handoff.claims.find((claim) => claim.authorizationId === allowed.authorizationId);
      if (!now || now.standing !== "allowed") {
        publicationBlocked = true;
        status = "stale";
        blockReason = "A factual authorization used by this brief was revoked or no longer matches its evidence.";
      }
    }
  } else {
    publicationBlocked = true;
    blockReason = "The Master Content Brief is no longer approved.";
  }
  if (status === current.status && publicationBlocked === current.publicationBlocked && blockReason === current.blockReason) return current;
  return replaceShortsBrief(projectId, { ...current, status, publicationBlocked, blockReason, updatedAt: at });
}
