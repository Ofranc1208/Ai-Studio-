import { z } from "zod/v4";

const EvalResultSchema = z.object({
  topics: z.array(z.object({
    id: z.enum(["01", "02", "03"]),
    topic: z.string(),
    evaluated: z.boolean(),
    scores: z.record(z.string(), z.number()).nullable(),
    overall: z.number().nullable(),
    eligible: z.boolean().nullable(),
    credibilityNote: z.string(),
    assessment: z.string(),
    notes: z.record(z.string(), z.string()),
  })),
  recommendedId: z.enum(["01", "02", "03"]).nullable(),
  explanation: z.string(),
  modelComparison: z.string(),
  source: z.enum(["model", "off", "error"]),
  reason: z.string().optional(),
  model: z.string().optional(),
  protocolSha256: z.string().optional(),
  note: z.string().optional(),
});

export const StorySchema = z.object({
  schema: z.literal("studio.story.v1"),
  id: z.string().min(8).max(80),
  brandId: z.string().min(1),
  label: z.string().max(200),
  source: z.string(),
  storyOrigin: z.enum(["model", "owner", ""]).default(""),
  ownerDirection: z.string().default(""),
  topics: z.array(z.string()).max(3).default([]),
  exploreSource: z.enum(["model", "off", "error", ""]).default(""),
  evaluation: EvalResultSchema.nullable().default(null),
  pick: z.number().int().min(0).max(2).nullable().default(null),
  solRecommendedId: z.enum(["01", "02", "03"]).nullable().default(null),
  decisionId: z.string().nullable().default(null),
  projectId: z.string().nullable().default(null),
  stage: z.enum(["story", "brief", "content", "review"]).default("story"),
  titleViewIndex: z.number().int().min(0).max(2).default(0),
  ledgerRefs: z.object({
    inspireAt: z.string().optional(),
    exploreAt: z.string().optional(),
    evaluateAt: z.string().optional(),
  }).default({}),
  archived: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const StoryPatchSchema = StorySchema.partial().omit({ schema: true, id: true, createdAt: true });

export type SavedStory = z.infer<typeof StorySchema>;

export const GODNOSE_STORY_ID = "zynava-godnose-vitamin-c-20261211";