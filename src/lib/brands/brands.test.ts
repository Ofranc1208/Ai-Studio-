import { describe, expect, it } from "vitest";
import { brandName, brandSlug, brandTitle, DEFAULT_BRANDS, mergeBrands } from "./brands";

describe("brands", () => {
  it("ships the four studio brands", () => {
    expect(DEFAULT_BRANDS.map((b) => b.name)).toEqual(["Zynava", "Biznuvita", "Smart Repayouts", "The Last Guardian"]);
  });
  it("makes slugs and titles", () => {
    expect(brandSlug("  Smart  Repayouts! ")).toBe("smart-repayouts");
    expect(brandTitle("the-last-guardian")).toBe("The Last Guardian");
  });
  it("merges defaults, added brands and project-only ids without duplicates", () => {
    const m = mergeBrands([{ id: "acme", name: "Acme Co" }, { id: "zynava", name: "dup" }], ["zynava", "old-brand", null]);
    expect(m.map((b) => b.id)).toEqual(["zynava", "biznuvita", "smart-repayouts", "the-last-guardian", "acme", "old-brand"]);
    expect(brandName(m, "old-brand")).toBe("Old Brand");
    expect(brandName(m, null)).toBe("No brand");
  });
});
