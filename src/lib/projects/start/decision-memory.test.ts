import { describe, expect, it } from "vitest";
import { parseRememberedDecision, type RememberedDecision } from "./decision-memory";

const saved: RememberedDecision = {
  brandId: "zynava",
  source: "Capsules vs Powders: Does It Matter?",
  topics: ["One line about labels.", "How can serving size make the labels harder to compare?", "A third line about the aisle."],
  pick: 1,
  decisionId: "decision-aaaabbbb",
  projectId: "capsule-powder",
  solRecommendedId: "02",
};

describe("remembered topic decision", () => {
  it("keeps the same project id after the stored decision is read again", () => {
    const again = parseRememberedDecision(JSON.stringify(saved));
    expect(again).toEqual(saved);
    expect(again?.projectId).toBe("capsule-powder");
    expect(again?.decisionId).toBe(saved.decisionId);
  });

  it("treats the same topic words with a new decision id as a different production", () => {
    const other = parseRememberedDecision(JSON.stringify({ ...saved, decisionId: "decision-ccccdddd", projectId: "capsule-powder-2" }));
    expect(other?.decisionId).not.toBe(saved.decisionId);
    expect(other?.projectId).not.toBe(saved.projectId);
    expect(other?.source).toBe(saved.source);
    expect(other?.topics).toEqual(saved.topics);
  });

  it("drops a missing, broken, or unfinished record", () => {
    expect(parseRememberedDecision(null)).toBeNull();
    expect(parseRememberedDecision("{")).toBeNull();
    expect(parseRememberedDecision(JSON.stringify({ ...saved, projectId: null }))?.projectId).toBeNull();
    expect(parseRememberedDecision(JSON.stringify({ ...saved, decisionId: "short" }))).toBeNull();
    expect(parseRememberedDecision(JSON.stringify({ ...saved, topics: saved.topics.slice(0, 2) }))).toBeNull();
  });
});
