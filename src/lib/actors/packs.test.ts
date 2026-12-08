import { describe, expect, it } from "vitest";
import { ShotSchema } from "@/lib/projects/schema";
import { EXPRESSION_IDS, INTERACTION_IDS, PERFORMANCE_IDS, matchExpression, packPrompt } from "./packs";

describe("supplemental pack definitions", () => {
  it("is Hannah's thirteen tiles, and standing is not one of them", () => {
    expect([...EXPRESSION_IDS, ...PERFORMANCE_IDS, ...INTERACTION_IDS]).toHaveLength(13);
    expect(PERFORMANCE_IDS).not.toContain("standing");
    expect(() => packPrompt("performance", "standing")).toThrow(/Unknown performance tile/);
    expect(() => packPrompt("outfit", "cape")).toThrow(/Unknown outfit tile/);
    expect(packPrompt("expression", "gentle-smile")).toMatch(/small closed-mouth smile/);
    expect(packPrompt("outfit", "training-top")).toMatch(/training top/);
  });

  it("matches one expression phrase and refuses a bare smile, a miss, and a contradiction", () => {
    expect(matchExpression("a gentle smile")).toEqual({ status: "one", id: "gentle-smile" });
    expect(matchExpression("she smiles")).toEqual({ status: "none" });
    expect(matchExpression("a serious smile").status).toBe("ambiguous");
    expect(matchExpression("broad smile, then serious").status).toBe("ambiguous");
  });

  it("leaves an older shot without a supplement on the default path", () => {
    expect(ShotSchema.parse({ id: "s1", order: 1, durationS: 3, technique: "still-motion" }).supplement).toBeNull();
  });
});
