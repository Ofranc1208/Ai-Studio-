import { z } from "zod";
import { ApprovalRecordSchema } from "@/lib/quality/approval";

/** Profile approval = voice identity (pins engine + characteristics). Take approval = the dialogue line. */
export const VoiceApprovalSchema = ApprovalRecordSchema;

export const VoiceCharacteristicsSchema = z.object({
  /** Engine speaker id, or the provider's voice name for import-only profiles. */
  speaker: z.string().min(1),
  language: z.string().min(1),
  instruct: z.string().default(""),
  /** Fixed sampling seed so takes are reproducible. */
  seed: z.number().int().nonnegative().optional(),
});

/** Where a take came from: a registered local engine or an imported external WAV. */
export const TakeSourceSchema = z.object({
  kind: z.enum(["engine", "import"]),
  provider: z.string().min(1),
  model: z.string().optional(),
  voice: z.string().optional(),
  license: z.string().min(1),
  usageRights: z.string().optional(),
  originalName: z.string().optional(),
});
export type TakeSource = z.infer<typeof TakeSourceSchema>;

export const VoiceSampleSchema = z.object({
  file: z.string(),
  text: z.string(),
  createdAt: z.string(),
  engine: z.record(z.unknown()).optional(),
  seed: z.number().optional(),
  sha256: z.string().optional(),
  durationS: z.number().optional(),
  sampleRate: z.number().optional(),
  source: TakeSourceSchema.optional(),
  /** Dialogue-audio approval; pins the take's sha256. Missing = pending (legacy takes). */
  approval: ApprovalRecordSchema.optional(),
});
export type VoiceSample = z.infer<typeof VoiceSampleSchema>;

/**
 * Designed voices (engine qwen3-tts-1.7b-designed): the take that defines the voice.
 * New lines clone this take, so its file hash is part of the profile pin.
 */
export const VoiceReferenceSchema = z.object({
  file: z.string().min(1),
  text: z.string().min(1),
  sha256: z.string().min(1),
  /** How the reference was made (VoiceDesign description and seed). */
  design: z.object({ model: z.string(), instruct: z.string(), seed: z.number().int().optional() }).optional(),
});
export type VoiceReference = z.infer<typeof VoiceReferenceSchema>;

/**
 * A technical measurement of one take: pace, pitch, level and words heard by the local recognizer.
 * It says nothing about naturalness, emotion or quality; those need a person listening.
 */
export const VoiceMeasurementSchema = z.object({
  at: z.string(),
  method: z.string().min(1),
  file: z.string().min(1),
  text: z.string(),
  wordsPerMinute: z.number().nullable(),
  medianPitchHz: z.number().nullable(),
  pitchVariationSemitones: z.number().nullable(),
  wordErrorRate: z.number().nullable(),
  clippedSamples: z.number().int().nonnegative().nullable(),
});
export type VoiceMeasurement = z.infer<typeof VoiceMeasurementSchema>;

export const VoiceProfileSchema = z.object({
  schema: z.literal("studio.voice.v1"),
  id: z.string(),
  displayName: z.string().min(1),
  actorId: z.string().nullable(),
  /** Registered engine (src/lib/voices/engine.ts) or the import-only provider record. */
  engine: z.object({
    id: z.string().min(1),
    model: z.string(),
    license: z.string().min(1),
    provider: z.string().optional(),
  }),
  characteristics: VoiceCharacteristicsSchema,
  samples: z.array(VoiceSampleSchema),
  reference: VoiceReferenceSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  approval: VoiceApprovalSchema,
  measurements: z.array(VoiceMeasurementSchema).default([]),
});

export type VoiceProfile = z.infer<typeof VoiceProfileSchema>;

/** @deprecated import QWEN3_SPEAKERS from ./qwen3-engine. */
export { QWEN3_SPEAKERS as CUSTOM_VOICE_SPEAKERS, QWEN3_TTS_MODEL as TTS_MODEL_ID } from "./qwen3-speakers";
