import { describe, expect, it } from "vitest";
import { visionCostUsd } from "./vision";

describe("vision cost", () => {
  it("prints a few hundred images as well under a dollar at the studio rate", () => {
    const cost = visionCostUsd(39 + 36 + 6 + 234);
    console.log(`vision worst-case for 315 images: $${cost.toFixed(4)}`);
    expect(cost).toBeLessThan(1);
  });
});