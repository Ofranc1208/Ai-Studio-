import { describe, expect, it } from "vitest";
import { ShotSchema } from "@/lib/projects/schema";
import { EXPRESSION_IDS, INTERACTION_IDS, PERFORMANCE_IDS, matchExpression, matchPerformance, packPrompt, wardrobeIdsFor } from "./packs";

describe("supplemental pack definitions", () => {
  it("is Hannah's thirteen tiles, and standing is not one of them", () => {
    expect([...EXPRESSION_IDS, ...PERFORMANCE_IDS, ...INTERACTION_IDS]).toHaveLength(13);
    expect(PERFORMANCE_IDS).not.toContain("standing");
    expect(() => packPrompt("performance", "standing")).toThrow(/Unknown performance tile/);
    expect(() => packPrompt("outfit", "cape")).toThrow(/Unknown outfit tile/);
    expect(packPrompt("expression", "gentle-smile")).toMatch(/small closed-mouth smile/);
    expect(packPrompt("outfit", "fitness-masculine")).toMatch(/fitness masculine outfit/);
  });

  it("matches one expression phrase and refuses a bare smile, a miss, and a contradiction", () => {
    expect(matchExpression("a gentle smile")).toEqual({ status: "one", id: "gentle-smile" });
    expect(matchExpression("she smiles")).toEqual({ status: "none" });
    expect(matchExpression("a serious smile").status).toBe("ambiguous");
    expect(matchExpression("broad smile, then serious").status).toBe("ambiguous");
    expect(matchPerformance("seated at the table")).toEqual({ status: "one", id: "seated" });
    expect(matchPerformance("a calm explanation")).toEqual({ status: "none" });
  });

  it("picks wardrobe from the work, and everyday is always there", () => {
    expect(wardrobeIdsFor(["fitness how-to"])).toEqual(["everyday-unisex", "fitness-feminine", "fitness-unisex"]);
    expect(wardrobeIdsFor(["black tie ceremony"])).not.toContain("formal-tuxedo");
    expect(wardrobeIdsFor(["business presentation"])).not.toContain("professional-masculine");
    expect(wardrobeIdsFor(["talking-head product"])).toEqual(["everyday-unisex"]);
    expect(packPrompt("outfit", "formal-tuxedo")).toMatch(/formal tuxedo outfit/);
    expect(packPrompt("detail", "three-quarter-back-left")).toMatch(/three-quarter back/);
    expect(() => packPrompt("detail", "eyes")).toThrow(/Unknown detail tile/);
  });

  it("leaves an older shot without a supplement on the default path", () => {
    expect(ShotSchema.parse({ id: "s1", order: 1, durationS: 3, technique: "still-motion" }).supplement).toBeNull();
  });
});
