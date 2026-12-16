import { describe, expect, it } from "vitest";
import { claimAuthorizationId } from "./identity";
import {
  buildBriefDocument,
  claimPublicationLine,
  decisionForSentence,
  researchModeOf,
  type BriefDocumentSource,
  type ClaimDecision,
} from "./document";

const STORY = "Albert Szent-Györgyi had isolated a substance from adrenal glands.\nThe second line stays in the export.";
const LIMITS = [
  "No external pages were read. The anecdote, publication dates, and naming sequence remain unverified for production.",
  "Do not call hexuronic acid a negotiated compromise unless a source supports that framing.",
];

function brief(over: Partial<BriefDocumentSource> = {}): BriefDocumentSource {
  return {
    status: "pending_review",
    note: "Written from the approved headline, the story concept as creative guidance, the brand file, and the model's knowledge. No external pages were read. Factual claims are not verified.",
    topic: "How did a chemist’s proposed name, “Godnose,” find its way into the history of vitamin C?",
    originalTopic: STORY,
    storyApproved: true,
    centralMessage: "Two lines of research met: one compound and one name.",
    audience: "General readers who recognize vitamin C.",
    whyTheyCare: "A proposed joke name makes the identification easier to see.",
    discoveries: [{
      text: "The names show what each line of research knew.",
      whyInteresting: "They are not successive labels.",
      creativeUse: "Keep both lines visible.",
      type: "inference",
      sourceIds: [],
    }],
    questions: ["Was Godnose an official name?"],
    opportunities: ["Open on the rejected name."],
    comparisons: [{ text: "A remembered joke and a printed name need different evidence.", illustration: true }],
    before: "The name can sound official.",
    after: "The name reads as a proposal.",
    engagement: ["The anecdote is worth telling without treating it as the published record."],
    claims: [{
      id: "C1",
      text: "Godnose was a proposed name, not an official one.",
      sourceId: "",
      quote: "",
      quoteMatched: false,
      support: "unsupported",
    }],
    limits: LIMITS,
    disclaimer: "Educational and entertaining. Not medical, financial, or product advice.",
    restrictions: "[OWNER] Do not make medical or therapeutic claims.",
    topicReviewRequired: false,
    sources: [],
    queries: ["", ""],
    approval: null,
    ...over,
  };
}

describe("master brief document", () => {
  it("copies the saved sections in full and labels a knowledge-only brief as knowledge-only", () => {
    const doc = buildBriefDocument(brief(), {
      company: "Zynava",
      projectId: "how-did-a-chemist-s-proposed-name-godnos",
      claimDecisions: [{ id: "C1", text: "Godnose was a proposed name, not an official one.", verified: false, provenance: "proposed", note: "needs verification; no external source" }],
    });
    const md = doc.markdown;
    for (const heading of [
      "Owner approval status",
      "Research mode and verification status",
      "Company and confirmed title",
      "Original approved story",
      "Core discovery",
      "Research discoveries",
      "Audience and educational value",
      "Before and after understanding",
      "Questions and misconceptions",
      "Creative opportunities",
      "Comparisons and illustrations",
      "Engagement opportunities",
      "Factual claims",
      "Research sources",
      "Limitations",
      "Editorial safeguards",
    ]) {
      expect(md).toContain(`## ${heading}`);
    }
    expect(md).toContain(STORY);
    expect(md).toContain("**Company:** Zynava");
    expect(md).toContain("**1. Classification:** inference");
    expect(md).toContain("**Illustration:** yes");
    expect(md).toContain(LIMITS[0]);
    expect(md).toContain(LIMITS[1]);
    expect(md).not.toContain(`${LIMITS.length} limit`);
    expect(md).toContain("[OWNER] Do not make medical or therapeutic claims.");
    expect(md).toContain("Generated from model knowledge. Public research was not requested.");
    expect(md).toContain("Pending review");
    expect(md).toContain("Factual support recorded: unsupported.");
    expect(md).toContain("not yet allowed in our videos");
    expect(md).toContain("does not verify a factual claim");
    expect(md).toContain("None recorded.");
    expect(doc.filename.endsWith("-master-brief.md")).toBe(true);
    expect(doc.filename).not.toMatch(/[\\/]|--/);
    expect(doc.sections.find((s) => s.heading === "Limitations")?.blocks).toHaveLength(2);
  });

  it("does not relabel a requested page run that saved no pages as model knowledge", () => {
    const failed = researchModeOf({
      queries: ["Which paper printed the name?", "When was the anecdote first published?"],
      sources: [],
      note: "search down",
    });
    expect(failed.id).toBe("external-not-run");
    expect(failed.summary).not.toMatch(/model knowledge/i);
    const missing = researchModeOf({
      queries: ["", ""],
      sources: [],
      note: "External research was requested, but Tavily is not configured. No pages were read, and a model-only brief was not substituted.",
    });
    expect(missing.id).toBe("external-not-run");
    expect(missing.summary).toMatch(/not substituted/);
    const doc = buildBriefDocument(brief({
      status: "incomplete",
      queries: ["Which paper printed the name?", "When was the anecdote first published?"],
      note: "search down",
      centralMessage: "",
    }), { company: "Zynava", projectId: "godnose" });
    expect(doc.markdown).toContain("Public research was requested.");
    expect(doc.markdown).not.toContain("Generated from model knowledge");
    expect(doc.markdown).toContain("Which paper printed the name?");
  });

  it("keeps an allowed claim unsupported", () => {
    const decisions: ClaimDecision[] = [{
      id: "C1",
      text: "Godnose was a proposed name, not an official one.",
      verified: true,
      provenance: "owner",
      support: "unsupported",
      quote: "",
      source: "",
      note: "needs verification; no external source approve by Owner at 2026-12-14T00:00:00.000Z",
      authorizationId: claimAuthorizationId({
        text: "Godnose was a proposed name, not an official one.",
        sourceId: "",
        quote: "",
        support: "unsupported",
      }),
    }];
    const md = buildBriefDocument(brief({ status: "approved", approval: { status: "approved", by: "Owner", at: "2026-12-14T00:00:00.000Z", notes: "" } }), {
      company: "Zynava",
      projectId: "godnose",
      claimDecisions: decisions,
    }).markdown;
    expect(md).toContain("**Status:** Approved");
    expect(md).toContain("Factual support recorded: unsupported.");
    expect(md).toContain("allowed in our videos");
    expect(md).toContain("does not mark the sentence factually supported");
    expect(claimPublicationLine({ id: "C1", text: "x", verified: false, provenance: "proposed", note: "reject by Owner at 2026-12-14T00:00:00.000Z" })).toMatch(/rejected for our videos/);
  });

  it("says how many retrieved passages were selected", () => {
    const md = buildBriefDocument(brief({
      sources: [{
        id: "S1",
        url: "https://example.test/page",
        title: "A retrieved page",
        publisher: "Example",
        retrievedAt: "2026-12-15T00:00:00.000Z",
        freshUntil: "2026-12-16T00:00:00.000Z",
        kind: "other",
        excerpt: "Selected text.",
        coverage: "page",
        passages: [1, 2, 3, 4, 5, 6],
        totalPassages: 23,
      }],
    }), { company: "Zynava", projectId: "coverage" }).markdown;
    expect(md).toContain("selected passages 6 of 23");
    expect(md).not.toContain("Coverage:** extracted page");
  });

  it("does not apply an owner decision to a different sentence that reused the id", () => {
    const decisions: ClaimDecision[] = [{
      id: "C3",
      text: "The first sentence.",
      verified: true,
      provenance: "owner",
      note: "approve by Owner",
      authorizationId: claimAuthorizationId({ text: "The first sentence." }),
    }];
    expect(decisionForSentence(decisions, { id: "C3", text: "The first sentence." })?.verified).toBe(true);
    expect(claimPublicationLine(decisionForSentence(decisions, { id: "C3", text: "A different sentence." }))).toBe("No decision on this sentence.");
  });
});
