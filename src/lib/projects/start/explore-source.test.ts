import { describe, expect, it } from "vitest";
import { resolveExploreSource } from "./explore-source";

describe("resolveExploreSource", () => {
  it("requires a story instead of inventing topics from an empty field", () => {
    expect(() => resolveExploreSource("  ")).toThrow(/story/i);
    expect(() => resolveExploreSource("")).toThrow(/story/i);
  });

  it("keeps a short owner-written story", () => {
    expect(resolveExploreSource("Vitamin D labels")).toBe("Vitamin D labels");
  });

  it("refuses a source over the character limit", () => {
    expect(() => resolveExploreSource("x".repeat(12_001))).toThrow(/12,001/);
  });
});
