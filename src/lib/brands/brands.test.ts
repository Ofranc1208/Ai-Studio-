import { describe, expect, it } from "vitest";
import { brandName, brandSlug, brandTitle, brandTopicRulesText, DEFAULT_BRANDS, defaultProfile, mergeBrands } from "./brands";

describe("brands", () => {
  it("ships the four studio brands", () => {
    expect(DEFAULT_BRANDS.map((b) => b.name)).toEqual(["Zynava", "Biznuvita", "Smart Repayouts", "The Last Guardian"]);
  });
  it("makes slugs and titles", () => {
    expect(brandSlug("  Smart  Repayouts! ")).toBe("smart-repayouts");
    const serving = brandSlug("The serving line that quietly doubles a supplement's real price");
    expect(serving.endsWith("-")).toBe(false);
    expect(serving).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(brandTitle("the-last-guardian")).toBe("The Last Guardian");
  });
  it("topic identity excludes production do-rules and CTA", () => {
    for (const b of DEFAULT_BRANDS) {
      const t = brandTopicRulesText(defaultProfile(b));
      expect(t).toContain("Audience:");
      expect(t).not.toMatch(/every cut/i);
      expect(t).not.toContain("Call to action");
      expect(t).not.toMatch(/^Do:/m);
    }
    const tlg = brandTopicRulesText(defaultProfile(DEFAULT_BRANDS[3]!));
    expect(tlg).not.toMatch(/Strong hook/i);
    const sr = brandTopicRulesText(defaultProfile(DEFAULT_BRANDS[2]!));
    expect(sr).not.toMatch(/realistic everyday settings/i);
  });

  it("merges defaults, added brands and project-only ids without duplicates", () => {
    const m = mergeBrands([{ id: "acme", name: "Acme Co" }, { id: "zynava", name: "dup" }], ["zynava", "old-brand", null]);
    expect(m.map((b) => b.id)).toEqual(["zynava", "biznuvita", "smart-repayouts", "the-last-guardian", "acme", "old-brand"]);
    expect(brandName(m, "old-brand")).toBe("Old Brand");
    expect(brandName(m, null)).toBe("No brand");
  });
});
