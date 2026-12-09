import { describe, expect, it } from "vitest";
import { cropPixels, DETAIL_CROPS } from "./detail-crops";
import { CROP_DETAIL_IDS } from "./packs";

describe("detail crop boxes", () => {
  it("covers every crop id and stays inside a studio portrait", () => {
    expect([...DETAIL_CROPS.map((c) => c.id)].sort()).toEqual([...CROP_DETAIL_IDS].sort());
    for (const spec of DETAIL_CROPS) {
      const px = cropPixels(752, 1392, spec.box);
      expect(px, spec.id).not.toBeNull();
      expect(px!.x + px!.w).toBeLessThanOrEqual(752);
      expect(px!.y + px!.h).toBeLessThanOrEqual(1392);
    }
  });

  it("refuses a crop that would be smaller than 64 pixels", () => {
    expect(cropPixels(200, 200, [0, 0, 0.2, 0.2])).toBeNull();
  });
});
