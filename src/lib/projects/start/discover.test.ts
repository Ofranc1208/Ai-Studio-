import { describe, expect, it } from "vitest";
import { distinctDirections, parseExplore, tooSimilar, topicProtocol } from "./discover";

describe("topic discovery", () => {
  it("rejects a reply that is not the expected JSON", () => {
    expect(parseExplore("not json")).toBeNull();
    expect(parseExplore('{"recommendation":"revise","alternatives":[]}')).toBeNull();
  });

  it("keeps a parsed model reply, including alternatives when the original is strongest", () => {
    const raw = `{"assessment":"Clear.","strengths":"Specific.","weaknesses":"","recommendation":"keep","suggestedTitle":"Sunny Window Myth","alternatives":[{"topic":"A shopper compares price per serving on two bottles.","angle":"Unit price","audienceValue":"Saves money","brandRelevance":"Fits Zynava","why":"A different visual promise.","title":"Price Per Serving"}]}`;
    const r = parseExplore(raw);
    expect(r?.source).toBe("model");
    expect(r?.alternatives[0]?.angle).toBe("Unit price");
    expect(r?.suggestedTitle).toBe("Sunny Window Myth");
  });

  it("drops a paraphrase and keeps a different direction", () => {
    expect(tooSimilar("How to compare vitamin D prices correctly", "How to compare vitamin D prices the right way")).toBe(true);
    const kept = distinctDirections([
      { topic: "How to compare vitamin D prices correctly", angle: "", audienceValue: "", brandRelevance: "", why: "Same idea.", title: "A" },
      { topic: "How to compare vitamin D prices the right way", angle: "", audienceValue: "", brandRelevance: "", why: "Paraphrase.", title: "B" },
      { topic: "Three things to check on a vitamin D label before you buy", angle: "Label", audienceValue: "Practical", brandRelevance: "Education", why: "A different job.", title: "C" },
    ], "vitamins");
    expect(kept.map((d) => d.title)).toEqual(["A", "C"]);
  });

  it("loads the topic protocol without the hook chapter", async () => {
    const z = await topicProtocol("zynava");
    const cinematic = await topicProtocol("the-last-guardian");
    expect(z.profile).toBe("educational");
    expect(z.text).toContain("Name one audience");
    expect(z.text).not.toMatch(/Hook in the first/);
    expect(z.text).toMatch(/100Topic/);
    expect(cinematic.text).not.toMatch(/100Topic/);
  });
});
