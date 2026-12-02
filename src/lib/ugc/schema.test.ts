import { describe, expect, it } from "vitest";
import { defaultTalkingPrompt, UgcClipSchema } from "./schema";

const v1 = {
  schema: "studio.ugc-clip.v1", id: "avery-quinn-talking-01", displayName: "x", actorId: "a", voiceId: "v", takeFile: "t.wav",
  videoFile: "clip.mp4", posterFile: null, prompt: "p", seed: 42, recipeId: "ltx-2.5-talking-clip", recipeFingerprint: "f",
  promptId: "439eccd2", width: 704, height: 1280, durationS: 7.04, fps: 24, frameCount: 169, elapsedMs: 1, createdAt: "c",
  updatedAt: "u", approval: { status: "pending_review", by: null, at: null }, sourcePending: { portrait: true, voice: true },
  job: { status: "success" },
};

describe("UgcClipSchema metadata", () => {
  it("upgrades v1 clips without inventing approval", () => {
    const c = UgcClipSchema.parse(v1);
    expect(c.schema).toBe("studio.ugc-clip.v2");
    expect(c.quality.production.status).toBe("production_review_pending");
    expect(c.engineId).toBe("legacy-cp3-single-stage");
  });
});

describe("defaultTalkingPrompt", () => {
  it("uses the actor's subject and never includes dialogue", () => {
    const p = defaultTalkingPrompt("male presenter", "His");
    expect(p).toContain("A photorealistic male presenter looks directly into the camera");
    expect(p).toContain("His lips and jaw move subtly in response to the supplied audio.");
    expect(p).not.toMatch(/says|"/);
  });
});
