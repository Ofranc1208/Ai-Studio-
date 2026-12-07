import { PromotionRecordSchema } from "@/lib/quality/promotion";
import { z } from "zod";
import { QualitySchema, initialQuality } from "@/lib/quality/schema";

const ID = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Legacy owner approval (v1). Kept in sync with quality.production for older UI. */
export const UgcApprovalSchema = z.object({
  status: z.enum(["draft", "pending_review", "approved", "rejected"]),
  by: z.string().nullable(),
  at: z.string().nullable(),
  notes: z.string().optional(),
});

export const UgcClipSchema = z
  .object({
    schema: z.enum(["studio.ugc-clip.v1", "studio.ugc-clip.v2"]),
    id: ID,
    displayName: z.string().min(1).max(120),
    actorId: z.string(),
    voiceId: z.string(),
    takeFile: z.string(),
    videoFile: z.string(),
    posterFile: z.string().nullable(),
    prompt: z.string(),
    negative: z.string().default(""),
    seed: z.number(),
    engineId: z.string().default("legacy-cp3-single-stage"),
    recipeId: z.string(),
    recipeFingerprint: z.string(),
    promptId: z.string().nullable(),
    width: z.number(),
    height: z.number(),
    durationS: z.number(),
    fps: z.number(),
    frameCount: z.number().nullable(),
    elapsedMs: z.number().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
    approval: UgcApprovalSchema,
    quality: QualitySchema.default(initialQuality()),
    /** Everything needed to reproduce the run (inputs, hashes, uploads, Comfy output). */
    repro: z.record(z.unknown()).default({}),
    sourcePending: z.object({ portrait: z.boolean(), voice: z.boolean() }),
    /** Scene image that conditioned the clip (null = the actor's master portrait). */
    sceneId: z.string().nullable().default(null),
    /**
     * Produced from unapproved inputs; can never be production-approved.
     * Legacy clips (no flag) are experimental if any source was pending.
     */
    experimental: z.boolean().optional(),
    /** Input and output hashes at generation. Production approval holds only while they still match. */
    pins: z.record(z.string()).default({}),
    /** Provenance of an experimental -> production promotion (src/lib/ugc/promote.ts). */
    promotion: PromotionRecordSchema.optional(),
    job: z.object({
      status: z.enum(["queued", "running", "success", "error"]),
      detail: z.string().optional(),
    }),
  })
  .transform((clip) => ({
    ...clip,
    schema: "studio.ugc-clip.v2" as const,
    experimental: clip.experimental ?? (clip.sourcePending.portrait || clip.sourcePending.voice),
  }));

export type UgcClip = z.output<typeof UgcClipSchema>;

export const CreateUgcClipInput = z.object({
  id: ID.optional(),
  displayName: z.string().min(1).max(120).optional(),
  actorId: ID,
  /** Approved scene still to animate; defaults to the actor's master portrait. */
  sceneId: ID.optional(),
  /** Absolute path to a project-file start image when the shot has no scene still. */
  imagePath: z.string().min(1).max(1000).optional(),
  /** Voice and take; default to the scene's dialogue audio reference. */
  voiceId: ID.optional(),
  takeFile: z.string().min(1).max(200).optional(),
  /** Allow unapproved inputs. The clip is stamped experimental and can never be approved. */
  experimental: z.boolean().default(false),
  /** Versioned benchmark (recipes/<recipe>/benchmarks/<id>) supplying default seed/negative. */
  benchmarkId: z.string().optional(),
  engineId: z.string().optional(),
  prompt: z.string().max(2000).optional(),
  /** Movement preset: one line appended to the prompt (calm / natural / expressive). */
  movement: z.enum(["calm", "natural", "expressive"]).optional(),
  negative: z.string().max(2000).optional(),
  seed: z.number().int().nonnegative().max(2 ** 48).optional(),
  aspect: z.enum(["9:16", "16:9"]).default("9:16"),
});
export type CreateUgcClip = z.infer<typeof CreateUgcClipInput>;

/**
 * Default A2V prompt: visual description only. The audio drives the mouth; the
 * spoken words are NOT put in the prompt (CP3 appended them, which the LTX
 * prompting guide does not do for A2V and which competes with the audio).
 * `subject` comes from the actor profile so no gender or identity is hardcoded.
 */
export function defaultTalkingPrompt(subject = "presenter", pronoun: "His" | "Her" | "Their" = "Their"): string {
  const s = subject.trim() || "presenter";
  return (
    `A photorealistic ${s} looks directly into the camera and speaks naturally. ` +
    `${pronoun} lips and jaw move subtly in response to the supplied audio. ` +
    `${pronoun} facial identity remains consistent. ${pronoun} expression is relaxed and confident. ` +
    `The camera remains stationary, with natural blinking and minimal head movement.`
  );
}
export const DEFAULT_TALKING_PROMPT = defaultTalkingPrompt();

/** Movement presets for talking clips (no new model: one sentence added to the A2V prompt). "natural" adds nothing: the default prompt already asks for natural blinking and minimal head movement. */
export const MOVEMENT_LINES = {
  calm: "Very calm delivery: the head stays almost completely still, shoulders relaxed, only gentle natural blinking.",
  natural: "",
  expressive: "Expressive delivery: small natural head nods and tilts, lively eyebrows and facial expressions, a few small hand-free shoulder movements, while the face stays fully in frame.",
} as const;
export type Movement = keyof typeof MOVEMENT_LINES;

export function withMovement(prompt: string, movement: Movement | undefined): string {
  const line = movement ? MOVEMENT_LINES[movement] : "";
  return line ? `${prompt.trim()} ${line}` : prompt;
}
