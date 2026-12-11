import { z } from "zod";
import { ApprovalRecordSchema } from "@/lib/quality/approval";

/** The identity anchor and the actor's voice profiles. Angles and packs hold every other picture. */
export const ActorReferencesSchema = z.object({
  masterPortrait: z.string().nullable(),
  /** Primary voice profile (voices library id). */
  voiceProfile: z.string().nullable(),
  /** Secondary local voice profile. It is a different voice, never a silent stand-in for the primary (see projects/voice-lock.ts). */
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

/**
 * What the pictures show. These describe the performer as seen, so a writer or image prompt can
 * match the master. They say nothing about personality, intelligence, expertise or occupation.
 * Ethnicity and gender are casting descriptors the owner records; code never chooses wardrobe from them.
 */
export const IdentitySchema = z.object({
  /** Apparent casting age as the master reads, for example "mid-50s to about 60". */
  apparentAge: z.string().max(60).default(""),
  gender: z.string().max(40).default(""),
  ethnicity: z.string().max(80).default(""),
  face: z.string().max(300).default(""),
  hair: z.string().max(200).default(""),
  eyes: z.string().max(80).default(""),
  skin: z.string().max(160).default(""),
  build: z.string().max(120).default(""),
  height: z.string().max(40).default(""),
  /** Marks a continuity supervisor checks: moles, scars, glasses, tattoos, beard pattern. */
  distinguishing: z.array(z.string().min(1).max(120)).max(12).default([]),
  /** The base look head to toe, lower half included, so seated and full-body frames can be checked against it. */
  baseWardrobe: z.string().max(300).default(""),
  /** One sentence for image prompts (look, apparent age, hair, base wardrobe). Never replaces the master portrait. */
  promptIdentity: z.string().max(500).default(""),
});
export type Identity = z.infer<typeof IdentitySchema>;

/** Production formats an actor can be cast in. A format is a casting option, not a demonstrated capability. */
export const FORMATS = ["cinematic-lead", "cinematic-supporting", "presenter", "ugc-storyteller", "educational", "commercial-spokesperson", "voice-over"] as const;
export type Format = (typeof FORMATS)[number];
export const FORMAT_LABEL: Record<Format, string> = {
  "cinematic-lead": "Cinematic lead",
  "cinematic-supporting": "Cinematic supporting",
  presenter: "Presenter",
  "ugc-storyteller": "UGC-style storyteller",
  educational: "Educational explainer",
  "commercial-spokesperson": "Commercial spokesperson",
  "voice-over": "Voice-over",
};

/**
 * Casting options. Potential roles are fictional suggestions, never facts about the performer.
 * No first-person product experience, credentials or testimonial persona belongs here.
 */
export const CastingSchema = z.object({
  formats: z.array(z.enum(FORMATS)).max(FORMATS.length).default([]),
  potentialRoles: z.array(z.string().min(1).max(80)).max(12).default([]),
  /** How to shoot and direct them: framing, light, delivery, pace. */
  direction: z.string().max(600).default(""),
  /** Casting cautions. Known defects of a single asset go in limitations instead. */
  avoid: z.string().max(300).default(""),
  /** Location ids (see /api/locations) where they look natural. */
  bestSettings: z.array(z.string().min(1).max(60)).max(10).default([]),
  /** Wardrobe categories the shared outfit boards are chosen from. */
  categories: z.array(z.string().min(1).max(40)).max(8).default([]),
  tags: z.array(z.string().min(1).max(40)).max(20).default([]),
});
export type Casting = z.infer<typeof CastingSchema>;

/**
 * A known limitation. `ref` names the asset: "master", "angle:<angle>", "<pack>:<tile>", "sample",
 * "voice:primary", "voice:local", or "identity" for the actor as a whole. With avoidUse the
 * reference selector never offers that asset, even when it is approved.
 */
export const LIMITATION_KINDS = ["identity-drift", "wardrobe-drift", "defect", "record-mismatch", "evidence-gap"] as const;
export const LimitationSchema = z.object({
  ref: z.string().min(1).max(80),
  kind: z.enum(LIMITATION_KINDS),
  note: z.string().min(1).max(300),
  avoidUse: z.boolean().default(false),
});
export type Limitation = z.infer<typeof LimitationSchema>;

/** A file kept on disk as history that no production path uses any more, and why. */
export const RetiredAssetSchema = z.object({
  file: z.string().min(1),
  sha256: z.string().nullable(),
  kind: z.string().min(1).max(40),
  reason: z.string().min(1).max(300),
  at: z.string(),
});
export type RetiredAsset = z.infer<typeof RetiredAssetSchema>;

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
  schema: z.literal("studio.actor.v2"),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  displayName: z.string().min(1).max(80),
  references: ActorReferencesSchema,
  identity: IdentitySchema.default({}),
  /** Reference-set angles (see ANGLES); empty until generated or uploaded. */
  angles: z.record(z.enum(ANGLES), AngleSchema).default({}),
  /** Supplemental tiles. A tile is used only after it is approved (see packs.ts). */
  packs: z.object({
    expression: z.record(z.string(), AngleSchema).default({}),
    performance: z.record(z.string(), AngleSchema).default({}),
    interaction: z.record(z.string(), AngleSchema).default({}),
    outfit: z.record(z.string(), AngleSchema).default({}),
    /** Three-quarter back views made from the master. */
    detail: z.record(z.string(), AngleSchema).default({}),
  }).default({}),
  /** A short talking clip that shows the actor and voice. Library-relative to the actor folder. */
  sample: z.object({ file: z.string(), sha256: z.string(), text: z.string().default(""), note: z.string().default(""), review: ApprovalRecordSchema.optional() }).nullable().default(null),
  /** Optional short reference video of the person (stored and shown; not yet used to drive generation). */
  referenceVideo: z.object({ file: z.string(), sha256: z.string(), note: z.string().default(""), at: z.string() }).nullable().default(null),
  casting: CastingSchema.default({}),
  limitations: z.array(LimitationSchema).default([]),
  /** Actors that must not appear in the same production with this one (resemblance), with the reason. */
  doNotPairWith: z.array(z.object({ actorId: z.string().min(1), reason: z.string().min(1).max(200) })).default([]),
  retired: z.array(RetiredAssetSchema).default([]),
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
  identity: IdentitySchema.partial().optional(),
  /** How prompts refer to the actor; defaults to a neutral presenter. */
  presentation: z.object({ subject: z.string().min(1).max(40), pronoun: z.enum(["His", "Her", "Their"]) }).optional(),
  casting: CastingSchema.partial().optional(),
});
