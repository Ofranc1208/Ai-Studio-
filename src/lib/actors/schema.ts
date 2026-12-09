import { z } from "zod";
import { ApprovalRecordSchema, ApprovalStatusSchema } from "@/lib/quality/approval";

export const ApprovalStatus = ApprovalStatusSchema;

export const ActorReferencesSchema = z.object({
  masterPortrait: z.string().nullable(),
  front: z.string().nullable(),
  side: z.string().nullable(),
  threeQuarter: z.string().nullable(),
  waistUp: z.string().nullable(),
  fullBody: z.string().nullable(),
  voiceProfile: z.string().nullable(),
  /** Secondary free local voice (e.g. a Qwen3-TTS designed voice) next to the primary voice. */
  localVoiceProfile: z.string().nullable().default(null),
});

/** The turnaround sheet: the master plus these angles, each made from the master only (never chained). */
export const ANGLES = ["front", "threeQuarterLeft", "threeQuarterRight", "profile", "back", "fullBody", "fullBodyLeft", "fullBodyRight"] as const;
export type Angle = (typeof ANGLES)[number];
/** What each angle is for. Writers and models read this to pick the right reference for a shot (max two approved angles plus the master per generation). */
export const ANGLE_USE: Record<Angle, string> = {
  front: "Straight-on talking shots, direct-to-camera lines, thumbnails and title cards; the cleanest face reference after the master.",
  threeQuarterLeft: "Natural talking shots where the person looks into the left of frame; best second reference for dialogue.",
  threeQuarterRight: "Mirror coverage of 3/4 left: use for the reverse shot or when the next shot needs the person looking into the right of frame.",
  profile: "Cutaways, reaction shots and thoughtful or listening moments; also a profile reference for side-on shots.",
  back: "Walk-away and over-the-shoulder establishing shots, looking at a screen or scene with the actor's back to camera.",
  fullBody: "Wide establishing shots (gym, outdoor, workshop) where posture, hands and wardrobe must be seen head to toe.",
  fullBodyLeft: "Full-body side view facing left of frame: walking or turning shots and wide coverage with screen direction left.",
  fullBodyRight: "Full-body side view facing right of frame: matching reverse wide shot with screen direction right.",
};
export const ANGLE_LABEL: Record<Angle, string> = { front: "Front", threeQuarterLeft: "3/4 left", threeQuarterRight: "3/4 right", profile: "Profile", back: "Back", fullBody: "Full body", fullBodyLeft: "Full body, left side", fullBodyRight: "Full body, right side" };

/** Casting notes: what the actor is good for, filter tags, and the recommended voice (a suggestion, not a voice profile). */
export const CastingSchema = z.object({
  goodFor: z.string().max(200).default(""),
  tags: z.array(z.string().min(1).max(40)).max(20).default([]),
  ethnicity: z.string().max(80).default(""),
  ageRange: z.string().max(40).default(""),
  gender: z.string().max(40).default(""),
  /** Short persona: who this person is on camera. */
  bio: z.string().max(600).default(""),
  /** Two to five words: the feel they bring (e.g. "warm, steady, trustworthy"). */
  vibe: z.string().max(120).default(""),
  /** Video formats they suit best (e.g. "UGC testimonial", "explainer", "street interview"). */
  bestFormats: z.array(z.string().min(1).max(60)).max(10).default([]),
  /** Why to pick this actor: the reasoning a writer or model can quote when choosing. */
  why: z.string().max(400).default(""),
  /** How to use them: framing, settings, delivery, pacing. Read this before writing their lines or prompts. */
  howToUse: z.string().max(600).default(""),
  /** When NOT to pick them. */
  avoid: z.string().max(300).default(""),
  /** Location ids (see /api/locations) where they look natural. */
  bestSettings: z.array(z.string().min(1).max(60)).max(10).default([]),
  /** Role categories such as fitness or everyday. Outfit kits are chosen from these. Empty for existing actors. */
  categories: z.array(z.string().min(1).max(40)).max(8).default([]),
  /** Sheet facts. Empty strings until the owner fills them. They do not replace the master portrait. */
  profile: z.object({
    height: z.string().max(40).default(""),
    body: z.string().max(80).default(""),
    hair: z.string().max(120).default(""),
    eyes: z.string().max(40).default(""),
    skin: z.string().max(80).default(""),
    style: z.string().max(80).default(""),
    occupation: z.string().max(80).default(""),
  }).default({}),
  /** One-line identity phrase to paste into an image prompt (look, age, hair, wardrobe). Never replaces the master portrait reference. */
  promptIdentity: z.string().max(500).default(""),
  voice: z
    .object({ provider: z.string().default("Google Gemini TTS"), voice: z.string().min(1), style: z.string().max(400).default(""), note: z.string().max(400).default("") })
    .nullable()
    .default(null),
});
export type Casting = z.infer<typeof CastingSchema>;

export const AngleVersionSchema = z.object({
  version: z.number().int().positive(),
  file: z.string(),
  sha256: z.string(),
  /** Hash of the master portrait this was made from; a different master makes the angle stale. */
  masterSha256: z.string(),
  /** Hash of the outfit reference this look was made from. Null when the generation record did not store one. */
  outfitSha256: z.string().nullable().default(null),
  recipeId: z.string().nullable().default(null),
  recipeFingerprint: z.string().nullable().default(null),
  seed: z.number().nullable().default(null),
  promptId: z.string().nullable().default(null),
  prompt: z.string().default(""),
  at: z.string(),
  /** Set when a newer version replaced this one. The file is kept; it is no longer the current or approved version. */
  superseded: z.object({ at: z.string(), reason: z.string() }).optional(),
});
export type AngleVersion = z.infer<typeof AngleVersionSchema>;

export const AngleSchema = z.object({
  versions: z.array(AngleVersionSchema).default([]),
  /** Version shown and used; older versions are kept. */
  current: z.number().int().positive().nullable().default(null),
  /** Approval of the current version; pins its file hash. */
  approval: ApprovalRecordSchema,
});
export type AngleRecord = z.infer<typeof AngleSchema>;

export const ActorSchema = z.object({
  schema: z.literal("studio.actor.v1"),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  displayName: z.string().min(1).max(80),
  appearance: z.string().default(""),
  personality: z.string().default(""),
  references: ActorReferencesSchema,
  /** Reference-set angles (see ANGLES); empty until generated or uploaded. */
  angles: z.record(z.enum(ANGLES), AngleSchema).default({}),
  /**
   * Supplemental tiles (expression, performance, interaction, outfit). Absent on older files.
   * The eight angles stay the identity set. A tile is used only after the owner approves it.
   */
  packs: z.object({
    expression: z.record(z.string(), AngleSchema).default({}),
    performance: z.record(z.string(), AngleSchema).default({}),
    interaction: z.record(z.string(), AngleSchema).default({}),
    outfit: z.record(z.string(), AngleSchema).default({}),
    /** Crops of existing angles, plus pending turnaround views that are not part of the eight-angle set. */
    detail: z.record(z.string(), AngleSchema).default({}),
  }).default({}),
  /** A short talking clip that shows the actor and voice (Cast step plays it on hover). Library-relative to the actor folder. */
  sample: z.object({ file: z.string(), sha256: z.string(), text: z.string().default(""), note: z.string().default(""), review: ApprovalRecordSchema.optional() }).nullable().default(null),
  /** Optional short reference video of the person (stored and shown; not yet used to drive generation). */
  referenceVideo: z.object({ file: z.string(), sha256: z.string(), note: z.string().default(""), at: z.string() }).nullable().default(null),
  casting: CastingSchema.default({}),
  /** How prompts refer to this actor (keeps gender/identity out of code). */
  presentation: z
    .object({ subject: z.string().default("presenter"), pronoun: z.enum(["His", "Her", "Their"]).default("Their") })
    .default({ subject: "presenter", pronoun: "Their" }),
  source: z
    .object({
      modelId: z.string(),
      recipeId: z.string(),
      prompt: z.string().optional(),
      seed: z.number().optional(),
      promptId: z.string().optional(),
      comfyuiVersion: z.string().optional(),
    })
    .optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  license: z.object({
    model: z.string(),
    status: z.enum(["cleared", "restricted", "unknown"]),
    notes: z.string().optional(),
  }),
  /** Master reference approval; pins the master portrait sha256 (src/lib/actors/approval.ts). */
  approval: ApprovalRecordSchema,
  productionHistory: z.array(
    z.object({
      at: z.string(),
      event: z.string(),
      detail: z.string().optional(),
    }),
  ),
});

export type Actor = z.infer<typeof ActorSchema>;

export const CreateActorInput = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  displayName: z.string().min(1).max(80),
  appearance: z.string().default(""),
  personality: z.string().default(""),
  /** How prompts refer to the actor; defaults to a neutral presenter. */
  presentation: z.object({ subject: z.string().min(1).max(40), pronoun: z.enum(["His", "Her", "Their"]) }).optional(),
  casting: CastingSchema.partial().optional(),
});
