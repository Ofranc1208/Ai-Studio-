import { describe, expect, it } from "vitest";
import { pcmToWav } from "./gemini-tts";
import { measureTake, takeChecks } from "./measure";

/** Voice-like test signal: a pitch glide with harmonics, short pauses, 24 kHz 16-bit. */
function voiceLike(seconds: number, f0a: number, f0b: number, amp = 0.4): Buffer {
  const sr = 24000;
  const n = Math.round(seconds * sr);
  const pcm = Buffer.alloc(n * 2);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const f = f0a + (f0b - f0a) * (0.5 - 0.5 * Math.cos(t * Math.PI * 4));
    ph += (2 * Math.PI * f) / sr;
    const gate = (i / sr) % 0.9 < 0.75 ? 1 : 0;
    const v = gate * amp * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph)) / 1.75;
    pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), i * 2);
  }
  return pcmToWav(pcm);
}

describe("measured take checks", () => {
  const text = "Compare the exact model across stores before you buy.";
  it("passes a natural male-range take", () => {
    const m = measureTake(voiceLike(3.6, 105, 150), text)!;
    expect(m.f0Median).toBeGreaterThan(95);
    expect(m.f0Median).toBeLessThan(160);
    expect(m.f0RangeSt).toBeGreaterThan(1.5);
    const c = takeChecks(m, text, "male");
    expect(c.filter((x) => !x.ok)).toEqual([]);
  });
  it("fails wrong pitch range, monotone, too fast and clipping", () => {
    const hi = takeChecks(measureTake(voiceLike(3.6, 230, 260), text)!, text, "male");
    expect(hi.find((x) => x.label.startsWith("pitch in"))!.ok).toBe(false);
    const flat = takeChecks(measureTake(voiceLike(3.6, 120, 120), text)!, text, "male");
    expect(flat.find((x) => x.label.startsWith("natural pitch"))!.ok).toBe(false);
    const fast = takeChecks(measureTake(voiceLike(1.2, 105, 150), text)!, text, "male");
    expect(fast.find((x) => x.label === "speaking pace")!.ok).toBe(false);
    const loud = takeChecks(measureTake(voiceLike(3.6, 105, 150, 1.6), text)!, text, "male");
    expect(loud.find((x) => x.label === "no clipping")!.ok).toBe(false);
  });
  it("adds WER only when given", () => {
    const m = measureTake(voiceLike(3.6, 105, 150), text, 0.3)!;
    expect(takeChecks(m, text, "male").find((x) => x.label.startsWith("words match"))!.ok).toBe(false);
  });
});

describe("word error rate", () => {
  it("scores words and tolerates the brand name's spelling", async () => {
    const { wordErrorRate } = await import("./measure");
    expect(wordErrorRate("Find the best price at Zynava.", "Find the best price at Zenava", ["Zynava"])).toBe(0);
    expect(wordErrorRate("Find the best price at Zynava.", "Find the best price at Zenava")).toBeCloseTo(1 / 6, 3);
    expect(wordErrorRate("It doesn't sell products itself.", "it doesn’t sell product itself")).toBeCloseTo(0.2, 3);
    expect(wordErrorRate("Double-check the label", "double check the label")).toBe(0);
  });
});
