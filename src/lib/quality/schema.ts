/**
 * Quality gates. A finished render is only "generation_completed"; it can
 * never become production_approved without an owner decision, and the owner
 * cannot approve a clip that failed (or skipped) technical validation.
 */
import { z } from "zod";

export const GenerationStatus = z.enum(["generation_completed", "generation_failed"]);
export const TechnicalStatus = z.enum([
  "technical_validation_pending",
  "technical_validation_passed",
  "technical_validation_failed",
]);
export const ProductionStatus = z.enum(["production_review_pending", "production_rejected", "production_approved"]);

export const QUALITY_CHECK_IDS = [
  "dialogueAccuracy",
  "voiceIdentity",
  "audioPreservation",
  "avSync",
  "facialIdentity",
  "naturalFacialMovement",
  "videoIntegrity",
] as const;
export type QualityCheckId = (typeof QUALITY_CHECK_IDS)[number];

/** Which checks a machine can measure here. Everything else needs a human. */
export const AUTOMATED_CHECKS: readonly QualityCheckId[] = ["audioPreservation", "videoIntegrity"];

export const CheckResult = z.object({
  status: z.enum(["pending", "pass", "fail", "not_measured"]),
  method: z.enum(["automated", "owner"]),
  evidence: z.string().optional(),
});

export const QualitySchema = z.object({
  generation: GenerationStatus,
  technical: z.object({
    status: TechnicalStatus,
    reportFile: z.string().nullable(),
    at: z.string().nullable(),
    failures: z.array(z.string()).default([]),
  }),
  production: z.object({
    status: ProductionStatus,
    by: z.string().nullable(),
    at: z.string().nullable(),
    notes: z.string().default(""),
  }),
  checks: z.record(z.enum(QUALITY_CHECK_IDS), CheckResult),
});
export type Quality = z.infer<typeof QualitySchema>;

export function initialQuality(): Quality {
  const checks = Object.fromEntries(
    QUALITY_CHECK_IDS.map((id) => [
      id,
      { status: "pending" as const, method: AUTOMATED_CHECKS.includes(id) ? ("automated" as const) : ("owner" as const) },
    ]),
  ) as Quality["checks"];
  return {
    generation: "generation_completed",
    technical: { status: "technical_validation_pending", reportFile: null, at: null, failures: [] },
    production: { status: "production_review_pending", by: null, at: null, notes: "" },
    checks,
  };
}
