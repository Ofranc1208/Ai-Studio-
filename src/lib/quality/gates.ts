import { StudioError } from "@/lib/comfy/errors";
import { AUTOMATED_CHECKS, QUALITY_CHECK_IDS, type Quality, type QualityCheckId } from "./schema";

export type TechnicalReport = {
  video: { codec: string; width: number; height: number; frames: number; fps: number; startS: number; durationS: number } | null;
  audioTracks: number;
  audio: { codec: string; sampleRate: number; channels: number; startS: number; durationS: number } | null;
  source: { durationS: number; trimmedS: number; sampleRate: number; channels: number; peak: number; clippedSamples: number };
  final: { peak: number; clippedSamples: number; leadingSilenceS: number | null; trailingSilenceS: number | null };
  correlation: { lagMs: number; r: number; windows: Array<{ t: number; lagMs: number; r: number }> } | null;
};

export type Expected = { frames: number; fps: number; width: number; height: number; trimS: number };

export const THRESHOLDS = {
  minCorrelation: 0.98,
  maxLagMs: 2,
  maxWindowLagSpreadMs: 2,
  maxDurationDiffS: 1 / 24 + 0.01,
  maxStartS: 0.001,
} as const;

/** Pure gate: turns measurements into pass/fail with reasons. No model-quality judgement here. */
export function evaluateTechnical(report: TechnicalReport, expected: Expected): { passed: boolean; failures: string[]; audio: boolean; video: boolean } {
  const vf: string[] = [];
  const af: string[] = [];
  const v = report.video;
  if (!v) vf.push("no video stream");
  else {
    if (v.frames !== expected.frames) vf.push(`frames ${v.frames} != expected ${expected.frames}`);
    if (Math.abs(v.fps - expected.fps) > 0.01) vf.push(`fps ${v.fps} != ${expected.fps}`);
    if (v.width !== expected.width || v.height !== expected.height) vf.push(`size ${v.width}x${v.height} != ${expected.width}x${expected.height}`);
    if (Math.abs(v.startS) > THRESHOLDS.maxStartS) vf.push(`video start ${v.startS}s`);
  }
  if (report.audioTracks !== 1) af.push(`audio tracks = ${report.audioTracks} (expected exactly 1, the original take)`);
  const a = report.audio;
  if (a) {
    if (Math.abs(a.startS) > THRESHOLDS.maxStartS) af.push(`audio start ${a.startS}s`);
    if (Math.abs(a.durationS - expected.trimS) > THRESHOLDS.maxDurationDiffS) af.push(`audio ${a.durationS}s vs trim ${expected.trimS.toFixed(3)}s`);
    if (v && Math.abs(a.durationS - v.durationS) > THRESHOLDS.maxDurationDiffS) af.push(`A/V duration differ: ${a.durationS}s vs ${v.durationS}s`);
  }
  const c = report.correlation;
  if (!c) af.push("audio correlation not measured");
  else {
    if (c.r < THRESHOLDS.minCorrelation) af.push(`final audio vs source r=${c.r} < ${THRESHOLDS.minCorrelation}`);
    if (Math.abs(c.lagMs) > THRESHOLDS.maxLagMs) af.push(`constant offset ${c.lagMs} ms`);
    const lags = c.windows.map((w) => w.lagMs);
    if (lags.length > 1 && Math.max(...lags) - Math.min(...lags) > THRESHOLDS.maxWindowLagSpreadMs) af.push(`drift: window lags ${Math.min(...lags)}..${Math.max(...lags)} ms`);
  }
  if (report.final.clippedSamples > report.source.clippedSamples) af.push("final audio has more clipped samples than the source");
  const failures = [...vf, ...af];
  return { passed: failures.length === 0, failures, audio: af.length === 0, video: vf.length === 0 };
}

export function applyTechnical(q: Quality, result: ReturnType<typeof evaluateTechnical>, reportFile: string, at: string): Quality {
  const checks = { ...q.checks };
  checks.audioPreservation = { status: result.audio ? "pass" : "fail", method: "automated", evidence: reportFile };
  checks.videoIntegrity = { status: result.video ? "pass" : "fail", method: "automated", evidence: reportFile };
  return {
    ...q,
    technical: { status: result.passed ? "technical_validation_passed" : "technical_validation_failed", reportFile, at, failures: result.failures },
    checks,
  };
}

export type ReviewInput = {
  decision: "approve" | "reject";
  by: string;
  notes?: string;
  checks?: Partial<Record<QualityCheckId, "pass" | "fail" | "not_measured">>;
};

/** Owner review. Approval requires technical pass AND every owner check marked pass. */
export function applyReview(q: Quality, input: ReviewInput, at: string): Quality {
  const checks = { ...q.checks };
  for (const [id, status] of Object.entries(input.checks ?? {}) as Array<[QualityCheckId, "pass" | "fail" | "not_measured"]>) {
    if (!QUALITY_CHECK_IDS.includes(id)) continue;
    if (AUTOMATED_CHECKS.includes(id)) continue; // owner cannot overwrite measured checks
    checks[id] = { status, method: "owner" };
  }
  if (input.decision === "approve") {
    if (q.technical.status !== "technical_validation_passed") {
      throw new StudioError("validation", "Cannot approve: technical validation has not passed.");
    }
    const open = QUALITY_CHECK_IDS.filter((id) => checks[id]?.status !== "pass");
    if (open.length > 0) throw new StudioError("validation", `Cannot approve: checks not passed: ${open.join(", ")}.`);
  }
  return {
    ...q,
    checks,
    production: {
      status: input.decision === "approve" ? "production_approved" : "production_rejected",
      by: input.by,
      at,
      notes: input.notes ?? "",
    },
  };
}
