import { describe, expect, it } from "vitest";
import { parseHeadline, suggestYoutubeHeadline } from "./headline";

describe("YouTube Shorts headlines", () => {
  it("accepts one line inside the YouTube limit and rejects a longer line", () => {
    expect(parseHeadline('Headline: "The bottle count is not the price"')).toBe("The bottle count is not the price");
    expect(parseHeadline("x".repeat(101))).toBe("");
  });

  it("uses the supplied chat and does not invent a headline when the reply is unusable", async () => {
    let seen = "";
    const ok = await suggestYoutubeHeadline("Compare vitamin D prices", "Shoppers overpay for vitamin D.", "Zynava", "zynava", "", async (system, user) => {
      seen = system + user;
      return "The bottle count is not the price";
    });
    expect(ok).toMatchObject({ headline: "The bottle count is not the price", source: "model" });
    expect(seen).toContain("YOUTUBE SHORTS HEADLINE PROTOCOL");
    expect(seen).toContain("information only");
    expect(seen).not.toMatch(/WRITER PACK/);
    const bad = await suggestYoutubeHeadline("Compare vitamin D prices", "Shoppers overpay for vitamin D.", "Zynava", "zynava", "", async () => "not a title ".repeat(20));
    expect(bad.source).toBe("error");
    expect(bad.headline).toBe("");
  });
});