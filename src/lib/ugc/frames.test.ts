import { describe, expect, it } from "vitest";
import { a2vStageDims, a2vTiming, alignDim, legacyCp3FrameLength } from "./frames";

describe("a2vTiming (official 1 + floor(fps*d/8)*8)", () => {
  it("never makes the video longer than the audio", () => {
    for (const d of [1, 2.5, 3.84, 5.04, 6.96, 9.99]) {
      const t = a2vTiming(d);
      expect(t.frames % 8).toBe(1);
      expect(t.trimS).toBeLessThanOrEqual(d + 1e-9);
      expect(t.frames / 24).toBeLessThan(d + 1 / 24 + 1e-9); // at most the "+1" frame past the audio
      expect(t.droppedTailS).toBeLessThan(8 / 24);
    }
  });
  it("matches EXP-B1: 3.84 s → 89 frames, trim 3.7083 s", () => {
    const t = a2vTiming(3.84);
    expect(t.frames).toBe(89);
    expect(t.trimS).toBeCloseTo(89 / 24, 9);
  });
  it("6.96 s → 161 frames (CP3 produced 169, i.e. 0.08 s of video past the audio)", () => {
    expect(a2vTiming(6.96).frames).toBe(161);
    expect(legacyCp3FrameLength(6.96).length).toBe(169);
  });
  it("does not stretch short takes (CP3 clamped 3.84 s up to 121 frames)", () => {
    expect(legacyCp3FrameLength(3.84).length).toBe(121);
    expect(a2vTiming(3.84).frames).toBeLessThan(121);
  });
  it("rejects takes outside the supported range instead of clamping", () => {
    expect(() => a2vTiming(0.5)).toThrow(RangeError);
    expect(() => a2vTiming(12)).toThrow(/Split/);
    expect(() => a2vTiming(Number.NaN)).toThrow(RangeError);
  });
});

describe("a2vStageDims", () => {
  it("uses the transposed official base for 9:16 and doubles it", () => {
    expect(a2vStageDims("9:16")).toEqual({ stage1: { width: 544, height: 960 }, final: { width: 1088, height: 1920 } });
    expect(a2vStageDims("16:9").stage1).toEqual({ width: 960, height: 544 });
  });
});

describe("alignDim", () => {
  it("floors to a multiple of 32", () => {
    expect(alignDim(720)).toBe(704);
    expect(alignDim(1280)).toBe(1280);
  });
});
