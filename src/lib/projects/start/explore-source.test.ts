import { describe, expect, it } from "vitest";
import { DEFAULT_COMPANY_TOPIC_ASSIGNMENT, resolveExploreSource } from "./explore-source";

describe("resolveExploreSource", () => {
  it("uses default assignment when input is empty and default is provided", () => {
    expect(resolveExploreSource("  ", DEFAULT_COMPANY_TOPIC_ASSIGNMENT)).toBe(DEFAULT_COMPANY_TOPIC_ASSIGNMENT);
  });

  it("refuses empty input without default", () => {
    expect(() => resolveExploreSource("", null)).toThrow(/approve business intelligence/i);
  });

  it("passes through owner direction when long enough", () => {
    expect(resolveExploreSource("Vitamin D labels", DEFAULT_COMPANY_TOPIC_ASSIGNMENT)).toBe("Vitamin D labels");
  });
});