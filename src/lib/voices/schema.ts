import { z } from "zod";

export const VoiceApprovalSchema = z.object({
  status: z.enum(["draft", "pending_review", "approved", "rejected"]),
  by: z.string().nullable(),
  at: z.string().nullable(),
});

export const VoiceCharacteristicsSchema = z.object({
  speaker: z.string().min(1),
  language: z.string().min(1),
  instruct: z.string().default(""),
  /** Fixed sampling seed so takes are reproducible. */
  seed: z.number().int().nonnegative().optional(),
});

export const VoiceSampleSchema = z.object({
  file: z.string(),
  text: z.string(),
  createdAt: z.string(),
  engine: z.record(z.unknown()).optional(),
  seed: z.number().optional(),
  sha256: z.string().optional(),
  durationS: z.number().optional(),
  sampleRate: z.number().optional(),
});

export const VoiceProfileSchema = z.object({
  schema: z.literal("studio.voice.v1"),
  id: z.string(),
  displayName: z.string().min(1),
  actorId: z.string().nullable(),
  engine: z.object({
    id: z.literal("qwen3-tts-0.6b-customvoice"),
    model: z.string(),
    license: z.literal("Apache-2.0"),
  }),
  characteristics: VoiceCharacteristicsSchema,
  samples: z.array(VoiceSampleSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
  approval: VoiceApprovalSchema,
});

export type VoiceProfile = z.infer<typeof VoiceProfileSchema>;

/** @deprecated import QWEN3_SPEAKERS from ./qwen3-engine. */
export { QWEN3_SPEAKERS as CUSTOM_VOICE_SPEAKERS, QWEN3_TTS_MODEL as TTS_MODEL_ID } from "./qwen3-engine";

