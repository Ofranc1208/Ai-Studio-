import { describe, expect, it } from "vitest";
import { locationUse, outfitUse } from "./suitability";

describe("creative suitability", () => {
  it("says when and why to choose an outfit, without listing the garments", () => {
    const text = outfitUse({
      formality: "professional",
      season: "all",
      occasions: ["meeting", "presentation"],
      activities: ["seated conversation"],
      characterStyles: ["steady"],
      environments: ["office"],
    });
    expect(text).toMatch(/Choose this for meeting or presentation/);
    expect(text).toMatch(/office/);
    expect(text).not.toMatch(/blazer|shirt|trousers/);
  });

  it("turns a room into a use", () => {
    expect(locationUse({ goodFor: ["family stories"], mood: "warm", whyItWorks: "The afternoon light feels trustworthy.", watchOut: "Avoid cold finance topics." })).toMatch(/Watch out/);
  });
});