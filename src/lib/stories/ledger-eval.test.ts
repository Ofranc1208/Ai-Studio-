import { describe, expect, it } from "vitest";
import { godnoseLibraryPatch } from "./import-godnose";
import { evalResultFromLedgerSheet } from "./ledger-eval";

const topics = [
  "How did a chemist's proposed name, \"Godnose,\" find its way into the history of vitamin C?",
  "Researchers could test an orange for vitamin C, so why was its identity still a mystery?",
  "Behind the words \"ascorbic acid\" on a juice carton is a story about a chemist who had a molecule and nutrition researchers who had a name.",
] as [string, string, string];

const sheet = [
  { id: "01" as const, topic: topics[0], scores: { curiosity: 5, audience: 4, engagement: 5, novelty: 5, value: 4, brand: 5 }, notes: { brand: "vitamin C history" }, eligible: true, overall: 94, credibilityNote: "Awaiting verification.", assessment: "Strong angle." },
  { id: "02" as const, topic: topics[1], scores: { curiosity: 5, audience: 4, engagement: 4, novelty: 4, value: 5, brand: 5 }, notes: {}, eligible: true, overall: 91, credibilityNote: "Check orange tests.", assessment: "Good puzzle." },
  { id: "03" as const, topic: topics[2], scores: { curiosity: 3, audience: 5, engagement: 4, novelty: 5, value: 4, brand: 5 }, notes: {}, eligible: true, overall: 87, credibilityNote: "Verify label.", assessment: "Reflective open." },
];

describe("evalResultFromLedgerSheet", () => {
  it("restores recommendation and overall scores without calling Sol", () => {
    const result = evalResultFromLedgerSheet(topics, sheet, { recommendedId: "01" });
    expect(result).not.toBeNull();
    expect(result!.recommendedId).toBe("01");
    expect(result!.topics[0]!.overall).toBe(94);
    expect(result!.topics[1]!.overall).toBe(91);
    expect(result!.topics[2]!.overall).toBe(87);
    expect(result!.topics[0]!.credibilityNote).toContain("Awaiting verification");
  });
});

describe("godnose library repair", () => {
  it("restores titles, model origin, and Sol's recommendation without setting a pick or rewriting the story", () => {
    const patch = godnoseLibraryPatch({
      source: "Albert Szent-Györgyi had isolated a substance from adrenal glands. The story stays.",
      topics: [],
      exploreSource: "",
      storyOrigin: "",
      solRecommendedId: null,
      pick: null,
      evaluation: { recommendedId: "01", topics: topics.map((topic) => ({ topic })) },
    }, null);
    expect(patch?.topics).toEqual([...topics]);
    expect(patch?.storyOrigin).toBe("model");
    expect(patch?.solRecommendedId).toBe("01");
    expect(patch?.exploreSource).toBe("model");
    expect(patch).not.toHaveProperty("pick");
    expect(patch).not.toHaveProperty("source");
    expect(patch).not.toHaveProperty("evaluation");
  });
});