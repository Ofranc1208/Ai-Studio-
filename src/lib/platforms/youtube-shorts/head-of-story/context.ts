/**
 * The package a YouTube Shorts brief is written from.
 * Purpose: turn the approved handoff into one compact prompt and the hashes that later freshness checks use.
 * Inputs: a project id.
 * Outputs: null until the Master Brief is approved. Otherwise the system and user text, the handoff, and three hashes.
 * Dependencies: briefHandoff, the Shorts protocol, the project and brief files.
 * Side effects: none. Reads only.
 * Consumers: estimate and generate.
 * Must not: include page excerpts, search queries, the writer pack, or the research protocol. A story sentence is not a fact.
 * Tests: youtube-shorts.test.ts.
 */
import { createHash } from "node:crypto";
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge";
import { readProject } from "@/lib/projects/store";
import { briefHandoff, type BriefHandoff } from "@/lib/projects/research-files/handoff";
import { readBrief } from "@/lib/projects/research-files/persist";
import type { MasterBrief } from "@/lib/projects/research-files/contract";
import { loadContentBriefInstruction, loadSpokenStoryInstruction } from "./instructions";
import { readShortsBrief } from "./store";
import type { ShortsBrief } from "./contract";

export type ShortsContext = {
  system: string;
  user: string;
  handoff: BriefHandoff;
  methodologySha256: string;
  parentSha256: string;
  authorizationSha256: string;
};

function sha256(value: unknown): string {
  return createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex");
}

export function parentFingerprint(brief: MasterBrief, ownerDirection: string): string {
  return sha256({
    decisionId: brief.decisionId,
    approvedAt: brief.approval?.at ?? "",
    topic: brief.topic,
    originalTopic: brief.originalTopic,
    centralMessage: brief.centralMessage,
    audience: brief.audience,
    whyTheyCare: brief.whyTheyCare,
    limits: brief.limits,
    restrictions: brief.restrictions,
    discoveries: brief.discoveries.map((item) => item.text),
    ownerDirection,
  });
}

export function authorizationFingerprint(handoff: BriefHandoff): string {
  return sha256(handoff.claims.map((claim) => ({
    authorizationId: claim.authorizationId,
    standing: claim.standing,
    support: claim.support,
    attribution: claim.attribution,
    quote: claim.quote,
    text: claim.text,
  })));
}

function grouped(handoff: BriefHandoff, standing: BriefHandoff["claims"][number]["standing"]) {
  return handoff.claims.filter((claim) => claim.standing === standing).map((claim) => ({
    id: claim.id,
    authorizationId: claim.authorizationId,
    text: claim.text,
    support: claim.support,
    attribution: claim.attribution,
    quote: claim.quote,
  }));
}

export async function shortsContext(projectId: string): Promise<ShortsContext | null> {
  const [{ current }, project, handoff, protocol] = await Promise.all([
    readBrief(projectId),
    readProject(projectId),
    briefHandoff(projectId),
    loadContentBriefInstruction(),
  ]);
  if (!current || current.status !== "approved" || !handoff) return null;
  const ownerDirection = project.topicDecision?.ownerDirection ?? "";
  const companyFacts = project.brandId ? await approvedKnowledgeBlock(project.brandId) : null;
  const user = JSON.stringify({
    confirmedTitle: current.topic,
    note: "confirmedTitle is the story title. It is not the public YouTube title.",
    story: {
      text: current.originalTopic,
      note: "Narrative context. Not factual permission.",
    },
    ownerDirection,
    centralMessage: handoff.centralMessage,
    audience: handoff.audience,
    whyTheyCare: handoff.whyTheyCare,
    before: handoff.before,
    after: handoff.after,
    moments: handoff.moments.map((moment) => ({
      text: moment.text,
      whyInteresting: moment.whyInteresting,
      creativeUse: moment.creativeUse,
      type: moment.type,
    })),
    opportunities: handoff.opportunities,
    comparisons: handoff.comparisons.map((row) => row.text).filter(Boolean),
    engagement: handoff.engagement,
    openQuestions: handoff.openQuestions,
    openQuestionsNote: "Unsettled. Not factual.",
    engagementNote: "Optional audience involvement. Not a required action.",
    companyFacts: companyFacts ?? "",
    limits: handoff.limits,
    disclaimer: handoff.disclaimer,
    restrictions: current.restrictions,
    claims: {
      allowed: grouped(handoff, "allowed"),
      undecided: grouped(handoff, "undecided").map((claim) => ({ ...claim, note: "Not a fact. A direction only." })),
      refused: grouped(handoff, "refused").map((claim) => ({ ...claim, note: "Not usable factual material." })),
    },
  });
  return {
    system: protocol.text,
    user,
    handoff,
    methodologySha256: protocol.sha256,
    parentSha256: parentFingerprint(current, ownerDirection),
    authorizationSha256: authorizationFingerprint(handoff),
  };
}

/** The spoken narration is written from the same handoff, plus the approved brief and its selected title. */
export async function spokenContext(projectId: string): Promise<{ system: string; user: string; handoff: BriefHandoff; brief: ShortsBrief } | null> {
  const [pack, brief, instruction] = await Promise.all([
    shortsContext(projectId),
    readShortsBrief(projectId),
    loadSpokenStoryInstruction(),
  ]);
  if (!pack || !brief || brief.status !== "approved" || brief.publicationBlocked) return null;
  const base = JSON.parse(pack.user) as Record<string, unknown>;
  return {
    system: instruction.text,
    user: JSON.stringify({
      ...base,
      selectedHeadline: brief.selectedHeadline,
      intendedDurationSeconds: Math.min(50, brief.creative.targetDurationSeconds),
      contentBrief: brief.creative,
    }),
    handoff: pack.handoff,
    brief,
  };
}
