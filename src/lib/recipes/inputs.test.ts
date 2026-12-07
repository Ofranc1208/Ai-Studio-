import { describe, expect, it } from "vitest";
import { recipeInputsKept } from "./inputs";

const FRAME = { width: 1080, height: 1920 };

describe("recipeInputsKept", () => {
  it("Z-Image to Qwen keeps seed and drops width and height", () => {
    const r = recipeInputsKept("qwen-image-edit-2511-reference", { seed: 7, width: 1088, height: 1920 }, FRAME);
    expect(r.inputs).toEqual({ seed: 7 });
    expect(r.dropped).toEqual(["width", "height"]);
  });

  it("Qwen to Z-Image keeps seed, drops the image file, and fills the frame size", () => {
    const r = recipeInputsKept("z-image-turbo-portrait", { seed: 7, image: { $file: "master.png" } }, FRAME);
    expect(r.inputs).toEqual({ seed: 7, width: 1088, height: 1920 });
    expect(r.dropped).toEqual(["image"]);
  });

  it("an unexpected leftover is refused, not dropped", () => {
    expect(() => recipeInputsKept("qwen-image-edit-2511-reference", { seed: 1, cfg: 4, mask: "x.png" }, FRAME)).toThrow(
      /does not take cfg, mask/,
    );
  });

  it("compatible keys on the same recipe stay", () => {
    expect(recipeInputsKept("z-image-turbo-portrait", { seed: 3, width: 720, height: 1280 }, FRAME).inputs).toEqual({
      seed: 3,
      width: 720,
      height: 1280,
    });
  });
});
