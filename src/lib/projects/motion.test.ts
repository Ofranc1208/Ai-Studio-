import { describe, expect, it } from "vitest";
import { loadRecipe } from "@/lib/recipes/load";
import { patchWorkflow } from "@/lib/recipes/validate";
import { h3Frames, h3Prompt, planBroll, resolveBrollRecipe } from "./motion";

const req = { imageRef: "studio/start.png", audioRef: "", durationS: 2.6, prompt: "She lowers the mug. Slow push in.", negative: "blur", seed: 7, aspect: "9:16" as const, filenamePrefix: "studio/x", jobTag: "t" };

describe("MiniMax H3 B-roll recipe", () => {
  it("frames sit on the 17k+5 grid and never go below the trained minimum", () => {
    for (const d of [0.5, 2.6, 5.17, 6, 9.4, 15]) {
      const f = h3Frames(d);
      expect((f - 5) % 17).toBe(0);
      expect(f).toBeGreaterThanOrEqual(Math.max(124, Math.ceil(d * 24)));
      expect(f - 17).toBeLessThan(Math.max(124, Math.ceil(d * 24)));
    }
    expect(h3Frames(2.6)).toBe(124);
  });

  it("wraps the shot text in H3's script format with the start image fully referenced", () => {
    expect(h3Prompt(" She sips. ")).toBe("For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.\n\nintegrated_multimodal_description:\n\n[Shot 1] She sips.");
  });

  it("plans allow-listed values only and patches the real recipe (fingerprint intact)", () => {
    expect(resolveBrollRecipe("minimax-h3-i2v")).toBe("minimax-h3-i2v");
    const pl = planBroll("minimax-h3-i2v", req);
    expect(pl.needsSilentAudio).toBe(false);
    expect(pl.values).not.toHaveProperty("negative");
    expect(pl.expected).toMatchObject({ frames: 124, fps: 24, width: 704, height: 1248 });
    const { manifest, workflow } = loadRecipe("minimax-h3-i2v");
    const g = patchWorkflow(workflow, manifest, pl.values);
    expect(g["8"]!.inputs!.length).toBe(124);
    expect(String(g["8"]!.inputs!.prompt)).toContain("[Shot 1] She lowers the mug.");
    expect(g["1"]!.inputs!.image).toBe("studio/start.png");
    expect(g["8"]!.inputs!.first_frame).toEqual(["2", 0]);
  });
});
