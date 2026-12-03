/**
 * Location (scene background) profile. One folder per location under <library>/_library/scenes-bg/<id>/:
 *   location.json   this profile (what the LLM writer and the image/video models read)
 *   cinematic/      versioned plates: <id>_<angle>_v<N>.png + .json sidecar (prompt, seed, approval)
 * Plates are never overwritten; new plates start as pending_review.
 */
import { z } from "zod";

export const LOCATION_ANGLES = ["master_wide", "front", "side", "left45", "right45", "reverse", "medium", "detail", "low", "high", "evening"] as const;
export type LocationAngle = (typeof LOCATION_ANGLES)[number];
export const ANGLE_LABEL: Record<string, string> = {
  master_wide: "Wide (master)",
  front: "Front, straight on",
  side: "Side",
  left45: "45° left",
  right45: "45° right",
  reverse: "Reverse",
  medium: "Medium",
  detail: "Close detail",
  low: "Low angle",
  high: "High angle",
  evening: "Evening / night",
};

const Text = (n: number) => z.string().max(n).default("");
const List = z.array(z.string().min(1).max(80)).max(12).default([]);

/** What the user can add to a location; every non-empty field is appended to the prompt when generating. */
export const LocationElementsSchema = z.object({
  props: List,
  timeOfDay: Text(60),
  weather: Text(60),
  mood: Text(60),
  extraDressing: Text(300),
});
export type LocationElements = z.infer<typeof LocationElementsSchema>;

export const LocationProfileSchema = z.object({
  schema: z.literal("studio.location.v1").default("studio.location.v1"),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  displayName: z.string().min(1).max(80),
  /** Home, Work, Commercial, Outdoor, Public, Studio. */
  category: Text(40),
  mood: Text(120),
  goodFor: List,
  bestFormats: List,
  /** One line: the key light, practicals and atmosphere. */
  lighting: Text(300),
  /** Where things are in the set: foreground, midground, background, opposite side. */
  layoutNote: Text(1200),
  palette: Text(300),
  atmosphere: Text(300),
  tags: List,
  /** Why the set works on screen: light, mood, layout in plain words (what the LLM writer reads). */
  whyItWorks: Text(700),
  /** Which brand(s) it suits and how, e.g. "Zynava: shopping and savings topics". */
  brandFit: List,
  /** Which angle suits which kind of shot, keyed by angle id (wide, front, side, left45, right45, reverse, medium, detail, low, high, evening). */
  angleGuide: z.record(z.string(), z.string().max(220)).default({}),
  /** What not to do in this set (continuity traps, known weak angles). */
  watchOut: Text(400),
  elements: LocationElementsSchema.default({}),
  updatedAt: Text(40),
});
export type LocationProfile = z.infer<typeof LocationProfileSchema>;

export const UpdateLocationFields = z.object({
  displayName: z.string().min(1).max(80).optional(),
  mood: z.string().max(120).optional(),
  goodFor: List.optional(),
  bestFormats: List.optional(),
  lighting: z.string().max(300).optional(),
  elements: LocationElementsSchema.partial().optional(),
});
export type UpdateLocation = z.infer<typeof UpdateLocationFields>;
