/**
 * Owner review of one factual claim (PH1-005).
 * Purpose: record whether the owner allows a sentence in our videos.
 * Inputs: project id, claim id, approve or reject, and the person's name.
 * Outputs: the project, with that claim's verified flag and provenance updated.
 * Dependencies: store, approval.ts (the studio must not be the reviewer).
 * Side effects: one project write and one history row.
 * Consumers: POST /api/projects/[id]/claims.
 * Must not: treat a model status, a matching quotation, or a missing reviewer as approval.
 * Tests: claims.test.ts, script-review.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { AUTOMATED_REVIEWER } from "@/lib/quality/approval";
import { conflictingAuthorizedIds } from "./research-files/conflicts";
import { claimAuthorizationId } from "./research-files/identity";
import { readBrief } from "./research-files/persist";
import type { Project } from "./schema";
import { readProject, writeProject } from "./store";

export async function reviewClaim(
  projectId: string,
  claimId: string,
  input: { decision: "approve" | "reject"; by: string; text?: string },
  at = new Date().toISOString(),
): Promise<Project> {
  const by = input.by.trim();
  if (!by || by === AUTOMATED_REVIEWER) throw new StudioError("validation", "A person has to review the claim. The studio never approves one.");
  const project = await readProject(projectId);
  const claim = project.brief.claims.find((c) => c.id === claimId && (input.text === undefined || c.text === input.text));
  if (!claim) throw new StudioError("validation", "That sentence is not on this project.");
  const { current, draft } = await readBrief(projectId);
  const brief = draft?.status === "pending_review" ? draft : current;
  const shown = brief?.claims.find((item) => item.id === claim.id && item.text === claim.text);
  if (brief && !shown) throw new StudioError("validation", "That sentence is not on the brief being reviewed.");
  if (input.decision === "approve") {
    const row = brief?.claims.find((item) => item.id === claim.id && item.text === claim.text);
    const blocked = row ? conflictingAuthorizedIds(row, brief?.claims ?? [], project.brief.claims) : [];
    if (blocked.length) {
      throw new StudioError("validation", `This sentence conflicts with ${blocked.join(", ")}, which is already allowed as a fact. Allow one side, or allow a sentence that states the disagreement.`);
    }
  }
  const stamp = `${input.decision} by ${by} at ${at}`;
  const binding = shown
    ? shown
    : { text: claim.text, sourceId: claim.source, quote: claim.quote ?? "", support: claim.support, attribution: claim.attribution };
  const next = {
    ...claim,
    source: shown?.sourceId ?? claim.source,
    quote: shown?.quote ?? claim.quote,
    support: shown?.support ?? claim.support,
    attribution: shown?.attribution ?? claim.attribution,
    authorizationId: claimAuthorizationId(binding),
    verified: input.decision === "approve",
    provenance: "owner" as const,
    note: [claim.note, stamp].filter(Boolean).join(" "),
  };
  return writeProject({
    ...project,
    brief: { ...project.brief, claims: project.brief.claims.map((c) => (c.id === claimId ? next : c)) },
    history: [...project.history, { at, event: "claim_review", detail: `${input.decision} ${claimId} by ${by}` }],
    updatedAt: at,
  });
}
