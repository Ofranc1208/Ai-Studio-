import { describe, expect, it } from "vitest";
import { looksGenerated } from "./retrieval";
import { selectPassages, splitPassages } from "./passages";

describe("passage selection", () => {
  it("keeps a relevant sentence that sits after the first 30,000 characters", () => {
    const early = "Navigation and a contents list. ".repeat(1_200);
    const late = "The decisive laboratory note says the compound was identified in the second report.";
    const text = `${early}\n\n${"filler paragraph about the building. ".repeat(40)}\n\n${late}`;
    expect(text.indexOf("decisive laboratory note")).toBeGreaterThan(30_000);
    const parts = splitPassages(text);
    const selected = selectPassages(parts, ["decisive", "laboratory", "identified"]);
    expect(selected.some((part) => part.text.includes("decisive laboratory note"))).toBe(true);
    expect(selected.some((part) => part.start > 30_000)).toBe(true);
  });

  it("does not treat one ordinary heading as a generated summary", () => {
    expect(looksGenerated("FAQs\n\nHow do I contact the archive?")).toBe(false);
    expect(looksGenerated("Key takeaways\nAI\nFAQs\nThis page was sparkles generated as an AI summary.")).toBe(true);
  });
});
