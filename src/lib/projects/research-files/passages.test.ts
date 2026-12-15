import { describe, expect, it } from "vitest";
import { quoteInSource } from "./contract";
import { looksGenerated } from "./retrieval";
import { assembleExcerpt, selectPassages, splitPassages } from "./passages";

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

  it("keeps the following sentence and does not join quotations across a gap", () => {
    const text = `${"Navigation only. ".repeat(80)}\n\nThe decisive laboratory note says the compound was identified in the second report.\n\nThe notebook margin names the same compound without repeating the search words.`;
    const parts = splitPassages(text, 400);
    const selected = selectPassages(parts, ["decisive", "laboratory"], 8_000);
    expect(selected.some((part) => part.text.includes("notebook margin"))).toBe(true);
    const excerpt = assembleExcerpt(selected, parts.length + 2);
    const joined = "identified in the second report. The notebook margin names the same";
    expect(quoteInSource(joined, excerpt)).toBe(false);
  });

  it("does not treat one ordinary heading as a generated summary", () => {
    expect(looksGenerated("FAQs\n\nHow do I contact the archive?")).toBe(false);
    expect(looksGenerated("Key takeaways\nAI\nFAQs\nThis page was sparkles generated as an AI summary.")).toBe(true);
  });
});
