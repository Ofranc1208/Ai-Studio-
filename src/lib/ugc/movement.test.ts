import { describe, expect, it, vi } from "vitest";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { setActorReferenceVideo } from "@/lib/actors/sample";
import { readActor } from "@/lib/actors/store";
import { mouthNote } from "@/lib/quality/mouth";
import { MOVEMENT_LINES, defaultTalkingPrompt, withMovement } from "./schema";

vi.mock("@/lib/comfy/client", () => ({}));

describe("talking-shot movement, mouth check notes, reference video", () => {
  useTempLibrary();

  it("adds one movement line; natural keeps the default prompt", () => {
    const base = defaultTalkingPrompt("presenter", "Her");
    expect(withMovement(base, "natural")).toBe(base);
    expect(withMovement(base, undefined)).toBe(base);
    expect(withMovement(base, "calm")).toBe(`${base} ${MOVEMENT_LINES.calm}`);
    expect(withMovement(base, "expressive")).toContain("head nods");
  });

  it("describes the mouth check for the take note", () => {
    expect(mouthNote(null)).toBe("mouth check: not run");
    expect(mouthNote({ verdict: "ok", score: 48.2, threshold: 15 })).toBe("mouth check: ok (48.2)");
    expect(mouthNote({ verdict: "flag", score: 2, threshold: 15 })).toMatch(/FLAG/);
  });

  it("stores reference videos as new versions and rejects non-MP4", async () => {
    await seedActor("rv1");
    const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(32)]);
    expect((await setActorReferenceVideo("rv1", mp4, { note: "phone clip" })).referenceVideo?.file).toBe("reference_video_v1.mp4");
    expect((await setActorReferenceVideo("rv1", mp4)).referenceVideo?.file).toBe("reference_video_v2.mp4");
    await expect(setActorReferenceVideo("rv1", png(8, 8, "x"))).rejects.toThrow(/MP4/);
    expect((await readActor("rv1")).referenceVideo?.note).toBe("");
  });
});
