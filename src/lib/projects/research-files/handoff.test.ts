import { describe, expect, it } from "vitest";
import { BriefSchema, type MasterBrief } from "./contract";
import { allowedFacts, handoffFrom } from "./handoff";
import { claimAuthorizationId } from "./identity";

function ownerDecision(claim: MasterBrief["claims"][number], verified: boolean) {
  return {
    id: claim.id,
    text: claim.text,
    source: claim.sourceId,
    quote: claim.quote,
    support: claim.support,
    attribution: claim.attribution,
    authorizationId: claimAuthorizationId(claim),
    verified,
    note: "",
    provenance: "owner" as const,
  };
}

function brief(status: MasterBrief["status"]): MasterBrief {
  return BriefSchema.parse({
    schema: "studio.masterBrief.v1",
    status,
    note: "",
    decisionId: "d1",
    topic: "Title",
    originalTopic: "Story",
    lunaTopics: [],
    solRecommendedId: null,
    selectedDiffersFromRecommendation: false,
    protocolSha256: "",
    queries: ["q1", "q2"],
    sources: [{ id: "S1", url: "https://example.org/a", title: "A", publisher: "example.org", retrievedAt: "2026-12-16T00:00:00Z", publishedAt: null, excerpt: "text", sha256: "x", kind: "general", freshUntil: "2027-12-16T00:00:00Z" }],
    centralMessage: " Two teams were chasing the same thing from opposite ends. ",
    audience: "Curious viewers",
    whyTheyCare: "It is on the carton.",
    discoveries: [
      { text: "He found it while looking for something else.", whyInteresting: "Accident", creativeUse: "Open on the browning fruit.", type: "from_source", sourceIds: ["S1"] },
      { text: "The test ran for weeks.", whyInteresting: "Patience", creativeUse: "Count the days.", type: "from_source", sourceIds: ["S1"] },
    ],
    questions: ["Who chose the name?"],
    opportunities: ["The accidental discovery."],
    comparisons: [],
    before: "Vitamins were named first.",
    after: "Here the molecule came first.",
    engagement: [],
    claims: [
      { id: "C1", text: "The test ran for weeks.", attribution: "Later reference article", sourceId: "S1", quote: "", quoteMatched: true, support: "direct" },
      { id: "C2", text: "He was a chef.", sourceId: "S1", quote: "", quoteMatched: false, support: "unsupported" },
      { id: "C3", text: "The name was refused.", sourceId: "S1", quote: "", quoteMatched: true, support: "partial" },
    ],
    limits: ["The editor's words are not recorded."],
    disclaimer: "Educational.",
    restrictions: "",
    topicReviewRequired: false,
    approval: status === "approved" ? { status: "approved", by: "Owner", at: "2026-12-16T00:00:00Z", notes: "" } : null,
  });
}

describe("brief handoff", () => {
  it("gives nothing until a person approves the brief", () => {
    expect(handoffFrom(null, [])).toBeNull();
    expect(handoffFrom(brief("pending_review"), [])).toBeNull();
    expect(handoffFrom(brief("rejected"), [])).toBeNull();
  });

  it("keeps the ranked material, the attribution, and each claim's owner standing", () => {
    const approved = brief("approved");
    const handoff = handoffFrom(approved, [
      ownerDecision(approved.claims[0]!, true),
      ownerDecision(approved.claims[2]!, false),
      { id: "C2", text: "He was a chef.", source: "S1", verified: true, note: "", provenance: "proposed" as const },
    ]);
    expect(handoff?.centralMessage).toBe("Two teams were chasing the same thing from opposite ends.");
    expect(handoff?.moments.map((m) => m.text)).toEqual(["He found it while looking for something else.", "The test ran for weeks."]);
    expect(handoff?.moments[0]?.sources).toEqual(["https://example.org/a"]);
    const byId = new Map(handoff?.claims.map((c) => [c.id, c]));
    expect(byId.get("C1")).toMatchObject({ standing: "allowed", attribution: "Later reference article", support: "direct", sourceUrl: "https://example.org/a" });
    expect(byId.get("C3")?.standing).toBe("refused");
    // A proposed row is not an owner decision, even with a verified flag.
    expect(byId.get("C2")?.standing).toBe("undecided");
  });

  it("does not carry an owner decision onto a changed sentence with the same id", () => {
    const handoff = handoffFrom(brief("approved"), [{ id: "C1", text: "The test ran for days.", source: "S1", verified: true, note: "", provenance: "owner" }]);
    expect(handoff?.claims.find((c) => c.id === "C1")?.standing).toBe("undecided");
  });

  it("lets a platform state only allowed claims, each with its qualification", () => {
    const approved = brief("approved");
    const handoff = handoffFrom(approved, [
      ownerDecision(approved.claims[0]!, true),
      ownerDecision(approved.claims[2]!, true),
    ]);
    const facts = allowedFacts(handoff);
    expect(facts.map((f) => f.id)).toEqual(["C1", "C3"]);
    expect(facts[0]?.text).toBe("The test ran for weeks. (Later reference article)");
    expect(facts[1]?.text).toBe("The name was refused. (support: partial)");
    expect(allowedFacts(handoffFrom(brief("pending_review"), []))).toEqual([]);
  });

  it("does not authorize a sentence just because the words match", () => {
    const approved = brief("approved");
    const sameWords = handoffFrom(approved, [
      { id: "C1", text: "The test ran for weeks.", source: "S1", verified: true, note: "", provenance: "owner" },
    ]);
    expect(sameWords?.claims.find((claim) => claim.id === "C1")?.standing).toBe("undecided");
    const rebound = { ...approved.claims[0]!, quote: "A different quotation." };
    const changedEvidence = handoffFrom(
      { ...approved, claims: [rebound, ...approved.claims.slice(1)] },
      [ownerDecision(approved.claims[0]!, true)],
    );
    expect(changedEvidence?.claims.find((claim) => claim.id === "C1")?.standing).toBe("undecided");
  });
});
