/**
 * Scene asset: one independently regenerable production still (talking scene
 * of an actor, or B-roll). Each scene has its own folder, versioned images that
 * are never overwritten, QC evidence, and its own approval.
 */
import { z } from "zod";
import { ApprovalRecordSchema } from "@/lib/quality/approval";
import { PromotionRecordSchema } from "@/lib/quality/promotion";
import { CheckResult } from "@/lib/quality/schema";

const ID = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Owner checks for a scene still, judged at full resolution against the master portrait. */
export const SCENE_CHECK_IDS = [
  "identityVsMaster",
  "proportionsAndAge",
  "skinAndHair",
  "handsAndBody",
  "lightingAndPerspective",
  "compositingArtifacts",
  "photographicRealism",
] as const;
export type SceneCheckId = (typeof SCENE_CHECK_IDS)[number];

/** Checks that do not apply to scenes without an actor. */
export const ACTOR_ONLY_SCENE_CHECKS: readonly SceneCheckId[] = ["identityVsMaster", "proportionsAndAge", "skinAndHair"];

export const SceneGenerationSchema = z.object({
  modelId: z.string().min(1),
  recipeId: z.string().nullable().default(null),
  recipeVersion: z.string().nullable().default(null),
  recipeFingerprint: z.string().nullable().default(null),
  /** Workflow JSON stored next to the image (large graphs live in files, not in scene.json). */
  workflowFile: z.string().nullable().default(null),
  prompt: z.string().default(""),
  negative: z.string().default(""),
  seed: z.number().nullable().default(null),
  settings: z.record(z.unknown()).default({}),
  /** How identity was preserved, e.g. "reference-conditioned" or "exact-face-composite". */
  identityMethod: z.string().default(""),
});
export type SceneGeneration = z.infer<typeof SceneGenerationSchema>;

export const SceneDialogueSchema = z.object({
  text: z.string(),
  voiceId: z.string().nullable().default(null),
  takeFile: z.string().nullable().default(null),
});

const FinishImage = z.object({ file: z.string(), sha256: z.string(), width: z.number().nullable(), height: z.number().nullable() });
export const SceneFinishSchema = z.object({
  step: z.string(),
  model: z.string(),
  modelId: z.string(),
  license: z.string(),
  settings: z.record(z.unknown()),
  /** The scene version and file this was made from. */
  sourceVersion: z.number().int().positive(),
  source: FinishImage,
  output: FinishImage,
  /** Provenance sidecar beside the output. */
  provenanceFile: z.string(),
  seconds: z.number(),
  peakVramMiB: z.number().nullable(),
  at: z.string(),
});
export type SceneFinish = z.infer<typeof SceneFinishSchema>;

export const SceneSchema = z.object({
  schema: z.literal("studio.scene.v1"),
  id: ID,
  /** Free-form grouping label (campaign/project); never interpreted by code. */
  projectId: z.string().nullable().default(null),
  kind: z.enum(["talking", "broll"]),
  displayName: z.string().min(1).max(120),
  description: z.string().default(""),
  actorId: z.string().nullable(),
  /** The master portrait this version was made from / checked against. */
  actorRef: z.object({ file: z.string(), sha256: z.string() }).nullable(),
  version: z.number().int().positive(),
  image: z.object({ file: z.string(), sha256: z.string(), width: z.number().nullable(), height: z.number().nullable() }),
  generation: SceneGenerationSchema,
  dialogue: SceneDialogueSchema.nullable().default(null),
  /** Experimental scenes can be animated experimentally but never approved. */
  experimental: z.boolean().default(false),
  qc: z.object({
    checks: z.record(z.enum(SCENE_CHECK_IDS), CheckResult).default({}),
    /** Comparison files (master vs still at comparable scale, full resolution). */
    evidence: z.array(z.string()).default([]),
  }),
  approval: ApprovalRecordSchema,
  /** Owner asked for a new version; the slot is filled by the next image replacement (no GPU work is started here). */
  pendingRegeneration: z.object({ version: z.number().int().positive(), by: z.string(), at: z.string(), notes: z.string().default("") }).nullable().optional(),
  /** Provenance of an experimental -> production promotion (src/lib/scenes/promote.ts). */
  promotion: PromotionRecordSchema.optional(),
  /** Finished derivatives (e.g. Kandinsky 2x). Separate files beside the still; never replace it or touch its approval. */
  finishes: z.array(SceneFinishSchema).default([]),
  history: z.array(z.object({ at: z.string(), event: z.string(), detail: z.string().optional() })).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Scene = z.infer<typeof SceneSchema>;

export const CreateSceneFields = z.object({
  id: ID,
  kind: z.enum(["talking", "broll"]).default("talking"),
  displayName: z.string().min(1).max(120),
  description: z.string().max(4000).default(""),
  actorId: ID.nullable().default(null),
  projectId: z.string().max(120).nullable().default(null),
  generation: SceneGenerationSchema,
  dialogue: SceneDialogueSchema.nullable().default(null),
  experimental: z.boolean().default(false),
});
export type CreateSceneInput = z.infer<typeof CreateSceneFields>;

export const UpdateSceneFields = z.object({
  displayName: z.string().min(1).max(120).optional(),
  description: z.string().max(4000).optional(),
  projectId: z.string().max(120).nullable().optional(),
  dialogue: SceneDialogueSchema.nullable().optional(),
});
