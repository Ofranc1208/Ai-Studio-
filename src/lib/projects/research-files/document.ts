/**
 * One reading of a saved Master Content Brief.
 * Purpose: the same sections for the full view, the clipboard, and the Markdown download.
 * Inputs: the saved brief, the company name already on screen, and the project's claim decisions.
 * Outputs: sections and one Markdown document. Nothing is stored.
 * Dependencies: identity.ts for the claim binding.
 * Side effects: none.
 * Consumers: the Master Brief document controls and the brief view.
 * Must not: rewrite the brief, call a model, or treat owner approval as factual verification.
 * Tests: document.test.ts.
 */
import { claimAuthorizationId } from "./identity";

export type ClaimDecision = {
  id: string;
  text: string;
  verified: boolean;
  provenance?: "owner" | "proposed" | "legacy-unprovenanced";
  note?: string;
  authorizationId?: string;
  source?: string;
  quote?: string;
  support?: "direct" | "partial" | "conflict" | "unsupported";
  attribution?: string;
};

export type BriefDocumentSource = {
  status: string;
  note: string;
  topic: string;
  originalTopic: string;
  storyApproved?: boolean;
  centralMessage: string;
  audience: string;
  whyTheyCare: string;
  discoveries: { text: string; whyInteresting: string; creativeUse: string; type: string; sourceIds: string[] }[];
  questions: string[];
  opportunities: string[];
  comparisons: { text: string; illustration: boolean }[];
  before: string;
  after: string;
  engagement: string[];
  claims: { id: string; text: string; sourceId: string; quote: string; quoteMatched: boolean; support: string }[];
  limits: string[];
  disclaimer: string;
  restrictions?: string;
  topicReviewRequired: boolean;
  sources: { id: string; url: string; title: string; publisher: string; retrievedAt: string; freshUntil: string; kind: string; excerpt: string; coverage?: string; passages?: number[]; totalPassages?: number }[];
  queries?: string[];
  approval: { status?: string; by: string; at: string; notes?: string } | null;
};

export const BRIEF_APPROVAL_DISTINCTION = "Approving this brief accepts the creative foundation. It does not verify a factual claim and does not allow a claim in a video.";
export const CLAIM_DECISION_DISTINCTION = "Allow in our videos permits that sentence in a video. Reject keeps it out. Neither action changes the factual support recorded on the brief.";

export type ResearchModeId = "knowledge" | "external" | "external-not-run" | "unlabeled";

export function researchModeOf(brief: { queries?: string[]; sources?: unknown[]; note?: string }): { id: ResearchModeId; summary: string } {
  const queries = (brief.queries ?? []).map((q) => q.trim()).filter(Boolean);
  const sources = brief.sources?.length ?? 0;
  const note = brief.note ?? "";
  if (queries.length > 0) {
    return sources > 0
      ? { id: "external", summary: `Generated with public research. ${sources} ${sources === 1 ? "source is" : "sources are"} saved with this brief.` }
      : { id: "external-not-run", summary: "Public research was requested. No pages were saved with this brief. A model-only brief was not substituted." };
  }
  if (/external research was requested|model-only brief was not substituted|research questions could not be used/i.test(note)) {
    return { id: "external-not-run", summary: "Public research was requested and was not performed. A model-only brief was not substituted." };
  }
  if (sources === 0 && /no external pages were read/i.test(note)) {
    return { id: "knowledge", summary: "Generated from model knowledge. Public research was not requested. No external pages were read." };
  }
  if (sources > 0) return { id: "external", summary: `Public sources are saved with this brief (${sources}).` };
  return { id: "unlabeled", summary: note.trim() || "Research mode is not labeled on this brief." };
}

export function factualSupportLine(claim: { sourceId?: string; quote?: string; quoteMatched?: boolean; support?: string }): string {
  const source = claim.sourceId?.trim() ? `Source ${claim.sourceId}.` : "No external source.";
  const support = claim.support?.trim() || "not recorded";
  const quote = claim.quoteMatched
    ? "The quotation appears in the retrieved text. A match is not proof."
    : claim.quote?.trim()
      ? "The quotation is not in the retrieved text."
      : "No quotation was saved.";
  return `${source} Factual support recorded: ${support}. ${quote} The owner has not marked this sentence factually verified.`;
}

function lastOwnerAction(note: string): "approve" | "reject" | null {
  let last: "approve" | "reject" | null = null;
  for (const match of note.matchAll(/\b(approve|reject) by /gi)) {
    const word = match[1]?.toLowerCase();
    if (word === "approve" || word === "reject") last = word;
  }
  return last;
}

/** A decision applies only to the same evidence binding. The same words with different evidence are undecided. */
export function decisionForSentence(
  decisions: ClaimDecision[],
  claim: { id: string; text: string; sourceId?: string; source?: string; quote?: string; support?: string; attribution?: string },
): ClaimDecision | undefined {
  const key = claimAuthorizationId(claim);
  const bound = decisions.find((row) => row.provenance === "owner" && row.authorizationId === key);
  if (bound) return bound;
  const ownerSameId = decisions.find((row) => row.provenance === "owner" && row.id === claim.id);
  if (ownerSameId) return { id: claim.id, text: claim.text, verified: false, provenance: "proposed", note: "stale-id" };
  return decisions.find((row) => row.id === claim.id && row.text === claim.text);
}

export function claimPublicationLine(decision: ClaimDecision | undefined): string {
  if (!decision) return "Owner decision: not recorded on the project.";
  if (decision.note === "stale-id") return "No decision on this sentence.";
  if (decision.provenance === "owner" && decision.verified) {
    return "Owner decision: allowed in our videos. This permits the sentence in a video. It does not mark the sentence factually supported.";
  }
  if (lastOwnerAction(decision.note ?? "") === "reject") {
    return "Owner decision: rejected for our videos. The factual support above is unchanged.";
  }
  return "Owner decision: not yet allowed in our videos.";
}

export function masterBriefDownloadName(topic: string, projectId: string): string {
  const slug = topic
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72)
    .replace(/-+$/g, "");
  return `${slug || projectId || "master-brief"}-master-brief.md`;
}

type BriefBlock =
  | { type: "p"; text: string }
  | { type: "item"; text: string }
  | { type: "label"; label: string; text: string }
  | { type: "quote"; text: string };

export type BriefSection = { heading: string; blocks: BriefBlock[] };

export type BriefDocument = {
  title: string;
  filename: string;
  markdown: string;
  sections: BriefSection[];
};

function recorded(value: string | undefined | null): string {
  if (value == null || !value.trim()) return "None recorded.";
  return value.replace(/\s+$/g, "");
}

function items(values: string[]): BriefBlock[] {
  if (!values.length) return [{ type: "p", text: "None recorded." }];
  return values.map((text) => ({ type: "item", text }));
}

function approvalStatus(brief: BriefDocumentSource): string {
  if (brief.status === "approved") return "Approved";
  if (brief.status === "rejected") return "Revision requested";
  if (brief.status === "pending_review") return "Pending review";
  if (brief.status === "incomplete") return "Incomplete";
  return brief.status || "None recorded.";
}

function coverageLabel(source: { coverage?: string; passages?: number[]; totalPassages?: number }): string {
  const selected = source.passages?.length ?? 0;
  if (source.coverage === "snippet") return "search snippet, not a full page";
  if (source.coverage === "page" && typeof source.totalPassages === "number" && selected > 0 && selected < source.totalPassages) {
    return `selected passages ${selected} of ${source.totalPassages}. The rest of the retrieved text was not used in synthesis.`;
  }
  if (source.coverage === "page") return "extracted page";
  return "not stored";
}

function day(value: string): string {
  return value ? value.slice(0, 10) : "None recorded.";
}

export function buildBriefDocument(
  brief: BriefDocumentSource,
  context: { company: string; projectId: string; claimDecisions?: ClaimDecision[] },
): BriefDocument {
  const mode = researchModeOf(brief);
  const decisions = context.claimDecisions ?? [];
  const queries = (brief.queries ?? []).map((q) => q.trim()).filter(Boolean);
  const sections: BriefSection[] = [
    {
      heading: "Owner approval status",
      blocks: [
        { type: "label", label: "Status:", text: approvalStatus(brief) },
        { type: "label", label: "Reviewed by:", text: recorded(brief.approval?.by) },
        { type: "label", label: "Reviewed at:", text: recorded(brief.approval?.at) },
        { type: "label", label: "Notes:", text: recorded(brief.approval?.notes) },
        { type: "p", text: BRIEF_APPROVAL_DISTINCTION },
      ],
    },
    {
      heading: "Research mode and verification status",
      blocks: [
        { type: "p", text: mode.summary },
        { type: "label", label: "Saved note:", text: recorded(brief.note) },
        { type: "label", label: "Search questions:", text: queries.length ? queries.join(" | ") : "None recorded." },
        { type: "label", label: "Sources saved:", text: String(brief.sources.length) },
        { type: "label", label: "Topic review required:", text: brief.topicReviewRequired ? "yes" : "no" },
        { type: "p", text: "A quotation match is a string check. It is not proof, and it is not owner verification. Unverified claims stay unsupported." },
      ],
    },
    {
      heading: "Company and confirmed title",
      blocks: [
        { type: "label", label: "Company:", text: recorded(context.company) },
        { type: "label", label: "Confirmed title:", text: recorded(brief.topic) },
        { type: "label", label: "Story marked approved on the brief:", text: brief.storyApproved ? "yes" : "no" },
      ],
    },
    {
      heading: "Original approved story",
      blocks: [{ type: "p", text: recorded(brief.originalTopic) }],
    },
    {
      heading: "Core discovery",
      blocks: [{ type: "p", text: recorded(brief.centralMessage) }],
    },
    {
      heading: "Research discoveries",
      blocks: brief.discoveries.length
        ? brief.discoveries.flatMap((d, i) => [
            { type: "label" as const, label: `${i + 1}. Classification:`, text: recorded(d.type) },
            { type: "p" as const, text: recorded(d.text) },
            { type: "label" as const, label: "Why it is interesting:", text: recorded(d.whyInteresting) },
            { type: "label" as const, label: "Creative use:", text: recorded(d.creativeUse) },
            { type: "label" as const, label: "Sources:", text: d.sourceIds.length ? d.sourceIds.join(", ") : "None recorded." },
          ])
        : [{ type: "p", text: "None recorded." }],
    },
    {
      heading: "Audience and educational value",
      blocks: [
        { type: "label", label: "Audience:", text: recorded(brief.audience) },
        { type: "label", label: "Why they care:", text: recorded(brief.whyTheyCare) },
      ],
    },
    {
      heading: "Before and after understanding",
      blocks: [
        { type: "label", label: "Before:", text: recorded(brief.before) },
        { type: "label", label: "After:", text: recorded(brief.after) },
      ],
    },
    { heading: "Questions and misconceptions", blocks: items(brief.questions) },
    { heading: "Creative opportunities", blocks: items(brief.opportunities) },
    {
      heading: "Comparisons and illustrations",
      blocks: brief.comparisons.length
        ? brief.comparisons.flatMap((c) => [
            { type: "item" as const, text: recorded(c.text) },
            { type: "label" as const, label: "Illustration:", text: c.illustration ? "yes" : "no" },
          ])
        : [{ type: "p", text: "None recorded." }],
    },
    { heading: "Engagement opportunities", blocks: items(brief.engagement) },
    {
      heading: "Factual claims",
      blocks: brief.claims.length
        ? brief.claims.flatMap((c) => [
            { type: "label" as const, label: c.id || "Claim", text: recorded(c.text) },
            { type: "p" as const, text: factualSupportLine(c) },
            { type: "label" as const, label: "Quotation:", text: recorded(c.quote) },
            { type: "p" as const, text: claimPublicationLine(decisionForSentence(decisions, c)) },
          ])
        : [{ type: "p", text: "None recorded." }],
    },
    {
      heading: "Research sources",
      blocks: brief.sources.length
        ? brief.sources.flatMap((s) => [
            { type: "label" as const, label: s.id || "Source", text: recorded(s.title) },
            { type: "label" as const, label: "Publisher:", text: recorded(s.publisher) },
            { type: "label" as const, label: "URL:", text: recorded(s.url) },
            { type: "label" as const, label: "Kind:", text: recorded(s.kind) },
            { type: "label" as const, label: "Coverage:", text: coverageLabel(s) },
            { type: "label" as const, label: "Retrieved:", text: day(s.retrievedAt) },
            { type: "label" as const, label: "Fresh until:", text: day(s.freshUntil) },
            { type: "label" as const, label: "Excerpt:", text: recorded(s.excerpt) },
          ])
        : [{ type: "p", text: "None recorded." }],
    },
    {
      heading: "Limitations",
      blocks: brief.limits.length
        ? brief.limits.map((text, i) => ({ type: "item" as const, text: `${i + 1}. ${text}` }))
        : [{ type: "p", text: "None recorded." }],
    },
    {
      heading: "Editorial safeguards",
      blocks: [
        { type: "p", text: recorded(brief.restrictions) },
        { type: "label", label: "Disclaimer:", text: recorded(brief.disclaimer) },
        { type: "p", text: CLAIM_DECISION_DISTINCTION },
      ],
    },
  ];
  const title = "Master Content Brief";
  return {
    title,
    filename: masterBriefDownloadName(brief.topic, context.projectId),
    sections,
    markdown: toMarkdown(title, sections),
  };
}

function blockMarkdown(block: BriefBlock): string {
  if (block.type === "item") return `- ${block.text}`;
  if (block.type === "quote") return `> ${block.text.replaceAll("\n", "\n> ")}`;
  if (block.type === "label") return `**${block.label}** ${block.text}`;
  return block.text;
}

function toMarkdown(title: string, sections: BriefSection[]): string {
  const parts = [`# ${title}`, ""];
  for (const section of sections) {
    parts.push(`## ${section.heading}`, "");
    for (const block of section.blocks) parts.push(blockMarkdown(block), "");
  }
  return `${parts.join("\n").trimEnd()}\n`;
}
