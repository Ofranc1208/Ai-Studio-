import { describe, expect, it } from "vitest";
import { acceptSource, cleanTitle, fallbackTitle, TOPIC_TEXT_MAX, youtubeHeadlineError, YOUTUBE_TITLE_MAX } from "./text";

describe("creative studio text limits", () => {
  it("names a project from the idea without calling a model", () => {
    expect(fallbackTitle("Make a video about whether sunny windows give you vitamin D")).toBe("Whether sunny windows give you vitamin D");
    expect(cleanTitle('Title: "Sunny Window Myth."')).toBe("Sunny Window Myth");
  });

  it("refuses a source over the limit instead of shortening it", () => {
    expect(() => acceptSource("x".repeat(TOPIC_TEXT_MAX + 1))).toThrow(/limit/);
    expect(acceptSource("A real topic")).toBe("A real topic");
  });

  it("rejects an owner headline over the YouTube limit", () => {
    expect(youtubeHeadlineError("x".repeat(YOUTUBE_TITLE_MAX + 1))).toMatch(/100/);
    expect(youtubeHeadlineError("The bottle count is not the price")).toBeNull();
  });
});
