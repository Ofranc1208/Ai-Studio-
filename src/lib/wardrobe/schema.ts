import { z } from "zod";
import { ApprovalRecordSchema } from "@/lib/quality/approval";

export const WARDROBE_CATEGORIES = ["everyday", "professional", "smart-casual", "formal", "fitness", "home", "outdoor", "sleepwear"] as const;
export const WARDROBE_CUTS = ["masculine", "feminine", "unisex"] as const;
export type WardrobeCategory = (typeof WARDROBE_CATEGORIES)[number];

/** One complete wearable outfit. It is not owned by an actor or a scene. */
export const OutfitSchema = z.object({
  schema: z.literal("studio.outfit.v1"),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  category: z.enum(WARDROBE_CATEGORIES),
  name: z.string().min(1).max(80),
  /** Clothing cut. It is not a fact about an actor. */
  cut: z.enum(WARDROBE_CUTS).default("unisex"),
  description: z.string().max(600).default(""),
  /** Fictional parts this outfit can dress. Not a named actor. */
  roles: z.array(z.string().max(80)).max(8).default([]),
  pieces: z.array(z.string().max(80)).max(12).default([]),
  colors: z.array(z.string().max(40)).max(8).default([]),
  materials: z.array(z.string().max(40)).max(8).default([]),
  footwear: z.string().max(80).default(""),
  accessories: z.array(z.string().max(80)).max(8).default([]),
  /** How the clothes sit. A cut, not a fact about an actor. */
  fit: z.string().max(80).default(""),
  /** Where this outfit should not be used, or what the current board gets wrong. */
  limitation: z.string().max(240).default(""),
  /** When set, suggestion skips this board. The file stays. */
  hold: z.string().max(240).default(""),
  formality: z.string().max(40).default(""),
  season: z.string().max(40).default(""),
  occasions: z.array(z.string().max(60)).max(8).default([]),
  activities: z.array(z.string().max(60)).max(8).default([]),
  characterStyles: z.array(z.string().max(60)).max(8).default([]),
  environments: z.array(z.string().max(60)).max(8).default([]),
  file: z.string().nullable().default(null),
  sha256: z.string().nullable().default(null),
  version: z.number().int().positive().default(1),
  approval: ApprovalRecordSchema,
});
export type Outfit = z.infer<typeof OutfitSchema>;
