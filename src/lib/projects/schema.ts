/**
 * Project document: the single authoritative plan of one production
 * (brief, script, masters, ordered shots, edit). Shots live inline and only
 * reference assets; actor, voice, scene and clip records keep their own
 * approvals (recalibration D3). Field names follow MarketMonth's YouTube Short
 * draft (narration, voiceDirection, onScreenText, motionPrompt, characterId).
 */
import { z } from "zod";
import { ApprovalRecordSchema, pendingApproval } from "@/lib/quality/approval";

const ID = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const History = z.array(z.object({ at: z.string(), event: z.string(), detail: z.string().optional() })).default([]);

/** Reference to an asset: a library record (scene, ugc clip, voice take) or a file inside the project folder. */
export const AssetRefSchema = z.object({
  kind: z.enum(["scene", "ugc", "voiceTake", "file"]),
  /** Record id (scene/ugc/voice); null for project files. */
  id: z.string().nullable().default(null),
  /** Project-relative file (kind "file") or the take file of a voice (kind "voiceTake"). */
  file: z.string().nullable().default(null),
  /** Hash recorded when the ref was attached; the gate re-checks it. */
  sha256: z.string().nullable().default(null),
  version: z.number().int().positive().nullable().default(null),
  note: z.string().default(""),
});
export type AssetRef = z.infer<typeof AssetRefSchema>;

/** A generated candidate (keyframe) or take (clip) with how it was made. */
export const TakeSchema = AssetRefSchema.extend({
  takeId: z.string().min(1),
  recipeId: z.string().nullable().default(null),
  recipeFingerprint: z.string().nullable().default(null),
  promptId: z.string().nullable().default(null),
  seed: z.number().nullable().default(null),
  experimental: z.boolean().default(false),
  /** Hash of the shot inputs this was made from (prompt, recipe, start image...); see baseline.ts. Null on older records. */
  sourceHash: z.string().nullable().default(null),
  at: z.string(),
});
export type Take = z.infer<typeof TakeSchema>;

export const TECHNIQUES = ["talking", "broll-i2v", "still-motion", "graphic"] as const;
export type Technique = (typeof TECHNIQUES)[number];

/** Shot fields the Director import writes; the shot keeps a copy so edits can be shown and reset (baseline.ts). */
export const DIRECTOR_FIELDS = ["beat", "durationS", "technique", "onScreenText", "camera", "imagePrompt", "motionPrompt", "negativePrompt", "notes", "lineIds", "claimIds"] as const;
export type DirectorField = (typeof DIRECTOR_FIELDS)[number];

export const ShotSchema = z.object({
  id: ID,
  order: z.number().int().nonnegative(),
  beat: z.string().default(""),
  durationS: z.number().positive(),
  technique: z.enum(TECHNIQUES),
  lineIds: z.array(z.string()).default([]),
  /** Ids of brief.claims this shot's lines or text state. */
  claimIds: z.array(z.string()).default([]),
  onScreenText: z.string().default(""),
  camera: z.object({ size: z.string().default(""), angle: z.string().default(""), move: z.string().default("") }).default({}),
  refs: z
    .object({
      characterId: z.string().nullable().default(null),
      voiceId: z.string().nullable().default(null),
      /** Ids of master entries (locations, props) this shot must match. */
      masterIds: z.array(z.string()).default([]),
    })
    .default({}),
  imagePrompt: z.string().default(""),
  motionPrompt: z.string().default(""),
  negativePrompt: z.string().default(""),
  startImage: AssetRefSchema.nullable().default(null),
  endImage: AssetRefSchema.nullable().default(null),
  audio: AssetRefSchema.nullable().default(null),
  /** B-roll motion recipe for this shot (ltx-2.5-i2v | ltx-2.5-a2v-two-stage); null = project default (STUDIO_BROLL_RECIPE or built-in). */
  motionRecipeId: z.string().nullable().default(null),
  /** Keyframe recipe and its per-shot inputs (e.g. seed, denoise, comp/mask files). */
  recipe: z.object({ id: z.string(), inputs: z.record(z.unknown()).default({}) }).nullable().default(null),
  candidates: z.array(TakeSchema).default([]),
  takes: z.array(TakeSchema).default([]),
  selectedTakeId: z.string().nullable().default(null),
  /** Approval of the selected take when it is a project file (library records carry their own). */
  approval: ApprovalRecordSchema.default(pendingApproval()),
  continuity: z
    .object({ mustKeep: z.array(z.string()).default([]), mustNotAppear: z.array(z.string()).default([]), prevShotId: z.string().nullable().default(null), nextShotId: z.string().nullable().default(null) })
    .default({}),
  notes: z.string().default(""),
  /** The Director import's values for DIRECTOR_FIELDS (null = hand-made shot). Edited = current value differs. */
  director: z.object({ at: z.string(), fields: z.record(z.unknown()) }).nullable().default(null),
});
export type Shot = z.infer<typeof ShotSchema>;

/** One edit cut: a window of a shot's selected media. Many cuts may use one longer clip. */
export const CutSchema = z.object({
  shotId: ID,
  inS: z.number().nonnegative().default(0),
  durationS: z.number().positive(),
  /** Push/pull from zoom[0] to zoom[1] (1 = none); capped by edit.maxZoom. */
  zoom: z.tuple([z.number().positive(), z.number().positive()]).default([1, 1]),
  /** Zoom focus as a fraction of the frame (0..1). */
  focus: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).default([0.5, 0.5]),
  /** Camera pan for still and graphic cuts: the focus moves linearly from `focus` to `focusTo` (needs zoom > 1 to have room). */
  focusTo: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).nullable().default(null),
  text: z.string().default(""),
});
export type Cut = z.infer<typeof CutSchema>;

export const AudioPlacementSchema = z.object({ ref: AssetRefSchema, startS: z.number().nonnegative(), inS: z.number().nonnegative().default(0), gainDb: z.number().default(0) });
export type AudioPlacement = z.infer<typeof AudioPlacementSchema>;

export const ProjectSchema = z.object({
  schema: z.literal("studio.project.v1"),
  id: ID,
  displayName: z.string().min(1).max(120),
  brandId: z.string().nullable().default(null),
  objective: z.string().default(""),
  format: z.object({
    durationS: z.number().positive(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().positive(),
    /** Pacing rule: no single cut longer than this. */
    maxCutS: z.number().positive(),
  }),
  style: z.record(z.string()).default({}),
  brief: z
    .object({
      topic: z.string().default(""),
      audience: z.string().default(""),
      hook: z.string().default(""),
      /** Hook candidates from the Director (the chosen one is `hook`). */
      hookOptions: z.array(z.string()).default([]),
      takeaway: z.string().default(""),
      claims: z.array(z.object({ id: z.string().default(""), text: z.string(), source: z.string().default(""), verified: z.boolean().default(false), note: z.string().default("") })).default([]),
      disclaimer: z.string().default(""),
      cta: z.string().default(""),
    })
    .default({}),
  script: z
    .object({
      lines: z.array(z.object({ id: z.string().min(1), speaker: z.string().nullable().default(null), narration: z.string(), voiceDirection: z.string().default("") })).default([]),
      approval: ApprovalRecordSchema.default(pendingApproval()),
    })
    .default({}),
  /** Locked references: characters (actor ids), voices, locations/props (scene ids or files). */
  masters: z
    .array(z.object({ id: z.string().min(1), kind: z.enum(["character", "voice", "location", "prop", "style"]), ref: AssetRefSchema, note: z.string().default("") }))
    .default([]),
  shots: z.array(ShotSchema).default([]),
  edit: z
    .object({
      /** Empty = one full-length cut per shot, in shot order. */
      cuts: z.array(CutSchema).default([]),
      /** Empty = each shot's audio placed where its first cut starts (keeps lip sync). */
      audio: z.array(AudioPlacementSchema).default([]),
      maxZoom: z.number().min(1).default(1.15),
      /** Project-relative or absolute font file for on-screen text; text is skipped when null. */
      fontFile: z.string().nullable().default(null),
      /** On-screen text look, relative to frame size. */
      textStyle: z.object({ sizeFrac: z.number().positive().default(0.07), yFrac: z.number().min(0).max(1).default(0.156), color: z.string().default("white"), box: z.string().default("0x1e140c@0.45") }).default({}),
      /** Optional extra ffmpeg video filter (e.g. a grade) applied to camera media, not to graphics. */
      videoFilter: z.string().default(""),
      encode: z.object({ crf: z.number().int().min(0).max(51).default(18), preset: z.string().default("medium"), audioBitrate: z.string().default("192k"), loudnessI: z.number().default(-14) }).default({}),
    })
    .default({}),
  renders: z.array(z.object({ version: z.number().int().positive(), file: z.string(), sha256: z.string(), at: z.string(), preview: z.boolean(), edlFile: z.string(), validation: z.object({ ok: z.boolean(), checks: z.array(z.object({ label: z.string(), ok: z.boolean(), detail: z.string() })), probe: z.unknown(), loudness: z.unknown() }).optional() })).default([]),
  history: History,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Project = z.infer<typeof ProjectSchema>;

/** Body for create/import: everything except bookkeeping. */
export const ProjectInputSchema = ProjectSchema.omit({ schema: true, renders: true, history: true, createdAt: true, updatedAt: true });
export type ProjectInput = z.input<typeof ProjectInputSchema>;
