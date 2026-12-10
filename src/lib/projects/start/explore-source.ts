/**
 * Owner direction for Creative Studio explore/evaluate.
 * Empty input is allowed when approved business knowledge exists; a default assignment is used.
 */
import { StudioError } from "@/lib/comfy/errors";
import { TOPIC_TEXT_MAX } from "./text";

/** Used when the Topic field is empty but approved Section D is active. Not stored on D:. */
export const DEFAULT_COMPANY_TOPIC_ASSIGNMENT = `Discover three genuinely different topic ideas for short educational videos using this company's approved business knowledge, content pillars, and editorial boundaries.

Balance education, entertainment, and organic brand awareness. Each line must offer meaningful value to this company's intended audience and strengthen its creative identity—not a forced price comparison or commercial message, and not trivia that only teaches a fact with no connection to who this company is for.

Think like an exceptional creative director who already knows the business.`;

export function resolveExploreSource(raw: string, defaultWhenEmpty: string | null): string {
  const trimmed = raw.replace(/\r\n/g, "\n").trim();
  if (trimmed.length >= 3) {
    if (trimmed.length > TOPIC_TEXT_MAX) {
      throw new StudioError("validation", `That source is ${trimmed.length.toLocaleString()} characters. The limit is ${TOPIC_TEXT_MAX.toLocaleString()}. Shorten it and try again.`);
    }
    return trimmed;
  }
  if (defaultWhenEmpty?.trim()) return defaultWhenEmpty.trim();
  throw new StudioError("validation", "Enter a topic, paste a story, upload a file, or approve business intelligence for this brand first.");
}

/** True when the owner left the Topic field empty and the default company assignment was used. */
export function usedDefaultCompanyAssignment(raw: string, resolved: string): boolean {
  return raw.replace(/\r\n/g, "\n").trim().length < 3 && resolved === DEFAULT_COMPANY_TOPIC_ASSIGNMENT;
}