/**
 * Final production: an ordered edit manifest of approved clips and approved
 * scene stills (B-roll, inserts), the registered render, and final approval.
 */
import { z } from "zod";
import { ApprovalRecordSchema } from "@/lib/quality/approval";
import { CheckResult } from "@/lib/quality/schema";

const ID = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Owner checks on the edited video, at full resolution and normal playback speed. */
export const FINAL_CHECK_IDS = [
  "identityInEditedFrames",
  "audioAtNormalSpeed",
  "lipSyncInEdit",
  "pacingAndCuts",
  "textAndCaptions",
  "noAggressiveZoom",
  "encodeQuality",
] as const;
export type FinalCheckId = (typeof FINAL_CHECK_IDS)[number];

export const SegmentSchema = z.object({
  kind: z.enum(["clip", "scene"]),
  id: ID,
  note: z.string().default(""),
});
export type Segment = z.infer<typeof SegmentSchema>;

export const ProductionSchema = z.object({
  schema: z.literal("studio.production.v1"),
  id: ID,
  displayName: z.string().min(1).max(120),
  /** Free-form grouping label; never interpreted by code. */
  projectId: z.string().nullable().default(null),
  /** Preview edits may use unapproved material; they can never be approved. */
  experimental: z.boolean().default(false),
  segments: z.array(SegmentSchema).min(1),
  render: z
    .object({
      version: z.number().int().positive(),
      file: z.string(),
      sha256: z.string(),
      at: z.string(),
      /** Encode/edit settings as recorded by the assembler (codec, crf, max zoom, music, captions...). */
      encode: z.record(z.unknown()).default({}),
      /** Segment hashes the render was assembled from. */
      inputPins: z.record(z.string()),
    })
    .nullable()
    .default(null),
  checks: z.record(z.enum(FINAL_CHECK_IDS), CheckResult).default({}),
  approval: ApprovalRecordSchema,
  history: z.array(z.object({ at: z.string(), event: z.string(), detail: z.string().optional() })).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Production = z.infer<typeof ProductionSchema>;

export const CreateProductionFields = z.object({
  id: ID,
  displayName: z.string().min(1).max(120),
  projectId: z.string().max(120).nullable().default(null),
  experimental: z.boolean().default(false),
  segments: z.array(SegmentSchema).min(1),
});
