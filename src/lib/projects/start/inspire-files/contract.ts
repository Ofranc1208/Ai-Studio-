/**
 * Inspire me response contract — one story concept, not a headline.
 */
import { z } from "zod/v4";
import { STORY_CONCEPT_MIN, TOPIC_TEXT_MAX } from "../text";

const InspireSchema = z.object({
  concept: z.string().min(1),
});

export type InspireResult = {
  direction: string;
  source: "model" | "off" | "error";
  reason?: "off" | "config" | "knowledge" | "budget" | "provider" | "invalid" | "internal";
  model?: string;
  note?: string;
};

function clipConcept(value: string): string {
  return value.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, TOPIC_TEXT_MAX);
}

export function parseInspire(raw: string): InspireResult | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = InspireSchema.safeParse(JSON.parse(match[0]) as unknown);
    if (!parsed.success) return null;
    const direction = clipConcept(parsed.data.concept);
    if (direction.length < STORY_CONCEPT_MIN) return null;
    return { direction, source: "model" };
  } catch {
    return null;
  }
}
