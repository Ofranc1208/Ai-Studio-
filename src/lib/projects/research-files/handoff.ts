/**
 * The approved Master Brief as every platform reads it.
 * Purpose: one place that turns the approved brief and the owner's claim decisions into the package a platform builds on
 * (YouTube Short or long, TikTok, Instagram, X, Quora, Medium). A platform may research further; it starts from this.
 * Inputs: the project id.
 * Outputs: null until a person has approved the brief. Otherwise the central idea, the ranked material, the claims with their standing, and the limits.
 * Dependencies: persist.ts (the brief files) and the project store (claim decisions).
 * Side effects: none. Reads only.
 * Consumers: production-intent.ts, and platform modules.
 * Must not: treat a pending or rejected brief as approved, mark a claim allowed without an owner decision, or drop a claim's attribution or support.
 * Tests: handoff.test.ts.
 */
import { readProject } from "../store";
import type { Project } from "../schema";
import type { MasterBrief } from "./contract";
import { claimAuthorizationId } from "./identity";
import { readBrief } from "./persist";

export type HandoffClaim = {
  id: string;
  authorizationId: string;
  text: string;
  attribution: string;
  support: MasterBrief["claims"][number]["support"];
  quote: string;
  sourceUrl: string;
  /** allowed: the owner allowed this evidence binding. refused: the owner refused it. undecided: this binding has no owner decision. */
  standing: "allowed" | "refused" | "undecided";
};

export type BriefHandoff = {
  centralMessage: string;
  audience: string;
  whyTheyCare: string;
  before: string;
  after: string;
  /** Discoveries strongest first. A platform that needs only a few takes the first ones. */
  moments: Array<{ text: string; whyInteresting: string; creativeUse: string; type: MasterBrief["discoveries"][number]["type"]; sources: string[] }>;
  opportunities: string[];
  comparisons: MasterBrief["comparisons"];
  engagement: string[];
  openQuestions: string[];
  claims: HandoffClaim[];
  limits: string[];
  disclaimer: string;
};

function standingOf(claim: MasterBrief["claims"][number], decisions: Project["brief"]["claims"]): HandoffClaim["standing"] {
  const key = claimAuthorizationId(claim);
  const decided = decisions.find((row) => row.provenance === "owner" && row.authorizationId === key);
  if (!decided) return "undecided";
  return decided.verified ? "allowed" : "refused";
}

/** The package from an approved brief. Pure, so a caller that already holds the files does not read them twice. */
export function handoffFrom(brief: MasterBrief | null, decisions: Project["brief"]["claims"]): BriefHandoff | null {
  if (!brief || brief.status !== "approved") return null;
  const urls = new Map(brief.sources.map((source) => [source.id, source.url]));
  return {
    centralMessage: brief.centralMessage.trim(),
    audience: brief.audience.trim(),
    whyTheyCare: brief.whyTheyCare.trim(),
    before: brief.before.trim(),
    after: brief.after.trim(),
    moments: brief.discoveries.map((d) => ({
      text: d.text.trim(),
      whyInteresting: d.whyInteresting.trim(),
      creativeUse: d.creativeUse.trim(),
      type: d.type,
      sources: d.sourceIds.map((id) => urls.get(id) ?? "").filter(Boolean),
    })).filter((d) => d.text),
    opportunities: brief.opportunities.map((x) => x.trim()).filter(Boolean),
    comparisons: brief.comparisons,
    engagement: brief.engagement.map((x) => x.trim()).filter(Boolean),
    openQuestions: brief.questions.map((x) => x.trim()).filter(Boolean),
    claims: brief.claims.map((c) => ({
      id: c.id,
      authorizationId: claimAuthorizationId(c),
      text: c.text,
      attribution: c.attribution ?? "",
      support: c.support,
      quote: c.quote,
      sourceUrl: urls.get(c.sourceId) ?? "",
      standing: standingOf(c, decisions),
    })),
    limits: brief.limits.map((x) => x.trim()).filter(Boolean),
    disclaimer: brief.disclaimer,
  };
}

/** The approved brief for platforms. A draft written after approval does not replace it until a person approves the draft. */
export async function briefHandoff(projectId: string): Promise<BriefHandoff | null> {
  const [{ current }, project] = await Promise.all([readBrief(projectId), readProject(projectId)]);
  return handoffFrom(current, project.brief.claims);
}

/**
 * The sentences a platform may state as facts: only claims a person allowed, each with its qualification.
 * A discovery, an opportunity, or a merged-away claim is context, not permission. Anything else needs the owner's review first.
 */
export function allowedFacts(handoff: BriefHandoff | null): Array<{ id: string; text: string; sourceUrl: string }> {
  if (!handoff) return [];
  return handoff.claims.filter((claim) => claim.standing === "allowed").map((claim) => {
    const qualifiers = [claim.attribution.trim(), claim.support !== "direct" ? `support: ${claim.support}` : ""].filter(Boolean);
    return { id: claim.id, text: qualifiers.length ? `${claim.text} (${qualifiers.join("; ")})` : claim.text, sourceUrl: claim.sourceUrl };
  });
}
