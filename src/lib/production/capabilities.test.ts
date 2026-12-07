import { describe, expect, it } from "vitest";
import { capabilitiesOf, recipeCapabilities } from "./capabilities";

describe("recipe capabilities are read from the graph, not assumed", () => {
  it("Qwen multiref: three image slots; image 1 sets the canvas (start latent), 2 and 3 only condition", () => {
    const c = recipeCapabilities("qwen-image-edit-2511-multiref");
    expect(c.imageSlots.map((s) => `${s.key}:${s.role}`)).toEqual(["image:canvas", "image2:reference", "image3:reference"]);
    expect(c).toMatchObject({ family: "qwen-edit", kind: "image", cfg: 4, steps: 30, sampler: "euler" });
  });

  it("PH1-003: the Qwen negative is mapped to the existing negative encoder and applies at CFG 4", () => {
    for (const id of ["qwen-image-edit-2511-reference", "qwen-image-edit-2511-multiref"]) expect(recipeCapabilities(id).negative).toBe("applied");
  });

  it("Z-Image zeroes the negative (CFG 1); LTX maps it but runs at CFG 1; MiniMax H3 has no negative input", () => {
    expect(recipeCapabilities("z-image-turbo-portrait")).toMatchObject({ negative: "zeroed", imageSlots: [], cfg: 1 });
    expect(recipeCapabilities("ltx-2.5-i2v").negative).toBe("no-effect");
    expect(recipeCapabilities("ltx-2.5-i2v").imageSlots.map((s) => s.role)).toEqual(["first-frame"]);
    expect(recipeCapabilities("minimax-h3-i2v").negative).toBe("none");
  });

  it("an empty negative encoder the recipe does not expose is reported as unmapped", () => {
    const wf = {
      "1": { class_type: "LoadImage", inputs: { image: "x.png" } },
      "2": { class_type: "VAEEncode", inputs: { pixels: ["1", 0] } },
      "3": { class_type: "CLIPTextEncode", inputs: { text: "" } },
      "4": { class_type: "CLIPTextEncode", inputs: { text: "" } },
      "5": { class_type: "KSampler", inputs: { positive: ["3", 0], negative: ["4", 0], latent_image: ["2", 0], cfg: 4 } },
      "6": { class_type: "SaveImage", inputs: { images: ["5", 0] } },
    };
    const c = capabilitiesOf({ id: "t", version: "1", targets: { image: { node: "1", input: "image" }, prompt: { node: "3", input: "text" } } }, wf);
    expect(c.negative).toBe("unmapped");
    expect(c.imageSlots[0]!.role).toBe("canvas");
  });
});
