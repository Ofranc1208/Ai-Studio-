import { describe, expect, it } from "vitest";
import { applyReview, applyTechnical, evaluateTechnical, type TechnicalReport } from "./gates";
import { initialQuality, QUALITY_CHECK_IDS } from "./schema";

const expected = { frames: 89, fps: 24, width: 1088, height: 1920, trimS: 89 / 24 };
// Values measured on EXP-B1 (prompt_id ca5a2c78…).
const good: TechnicalReport = {
  video: { codec: "h264", width: 1088, height: 1920, frames: 89, fps: 24, startS: 0, durationS: 3.706 },
  audioTracks: 1,
  audio: { codec: "aac", sampleRate: 24000, channels: 1, startS: 0, durationS: 3.708 },
  source: { durationS: 3.84, trimmedS: 3.7083, sampleRate: 24000, channels: 1, peak: 0.7305, clippedSamples: 0 },
  final: { peak: 0.7279, clippedSamples: 0, leadingSilenceS: 0.2, trailingSilenceS: 0.16 },
  correlation: { lagMs: 0, r: 0.99943, windows: [{ t: 0, lagMs: 0, r: 0.999 }, { t: 0.5, lagMs: 0, r: 0.999 }] },
};

describe("render success never implies approval", () => {
  it("starts as generation_completed + production_review_pending", () => {
    const q = initialQuality();
    expect(q.generation).toBe("generation_completed");
    expect(q.technical.status).toBe("technical_validation_pending");
    expect(q.production.status).toBe("production_review_pending");
    expect(Object.keys(q.checks).sort()).toEqual([...QUALITY_CHECK_IDS].sort());
  });
  it("technical pass alone leaves production pending", () => {
    const q = applyTechnical(initialQuality(), evaluateTechnical(good, expected), "r.json", "now");
    expect(q.technical.status).toBe("technical_validation_passed");
    expect(q.production.status).toBe("production_review_pending");
    expect(q.checks.audioPreservation?.status).toBe("pass");
    expect(q.checks.avSync?.status).toBe("pending");
  });
});

describe("evaluateTechnical", () => {
  it("passes the EXP-B1 measurements", () => {
    expect(evaluateTechnical(good, expected)).toMatchObject({ passed: true, failures: [] });
  });
  it("detects constant offset, drift, extra tracks and wrong frame counts", () => {
    const bad: TechnicalReport = {
      ...good,
      audioTracks: 2,
      video: { ...good.video!, frames: 169 },
      correlation: { lagMs: 40, r: 0.99, windows: [{ t: 0, lagMs: 0, r: 0.99 }, { t: 3, lagMs: 30, r: 0.99 }] },
    };
    const f = evaluateTechnical(bad, expected).failures.join(" | ");
    expect(f).toMatch(/frames 169/);
    expect(f).toMatch(/audio tracks = 2/);
    expect(f).toMatch(/constant offset 40/);
    expect(f).toMatch(/drift/);
  });
  it("fails when the final audio is not the source (generated or replaced audio)", () => {
    expect(evaluateTechnical({ ...good, correlation: { lagMs: 0, r: 0.2, windows: [] } }, expected).audio).toBe(false);
  });
});

describe("applyReview", () => {
  const passed = applyTechnical(initialQuality(), evaluateTechnical(good, expected), "r.json", "now");
  const allOwner = { dialogueAccuracy: "pass", voiceIdentity: "pass", avSync: "pass", facialIdentity: "pass", naturalFacialMovement: "pass" } as const;
  it("refuses approval before technical validation", () => {
    expect(() => applyReview(initialQuality(), { decision: "approve", by: "Oscar", checks: allOwner }, "t")).toThrow(/technical/);
  });
  it("refuses approval with any owner check open", () => {
    expect(() => applyReview(passed, { decision: "approve", by: "Oscar", checks: { ...allOwner, avSync: "fail" } }, "t")).toThrow(/avSync/);
  });
  it("approves only when everything passes, and owners cannot overwrite measured checks", () => {
    const q = applyReview(passed, { decision: "approve", by: "Oscar", checks: { ...allOwner, audioPreservation: "fail" } as never }, "t");
    expect(q.production.status).toBe("production_approved");
    expect(q.checks.audioPreservation?.method).toBe("automated");
  });
  it("records rejection with reasons", () => {
    const q = applyReview(initialQuality(), { decision: "reject", by: "Oscar", notes: "lip sync", checks: { avSync: "fail" } }, "t");
    expect(q.production).toMatchObject({ status: "production_rejected", by: "Oscar", notes: "lip sync" });
  });
});
