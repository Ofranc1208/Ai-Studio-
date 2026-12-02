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
});

export const ActorSchema = z.object({
  schema: z.literal("studio.actor.v1"),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  displayName: z.string().min(1).max(80),
  appearance: z.string().default(""),
  personality: z.string().default(""),
  references: ActorReferencesSchema,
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
});
