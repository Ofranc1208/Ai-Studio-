/**
 * Shared text rules for Creative Studio.
 * Responsibility: size limits and line cleanup. No model calls and no files.
 * Inputs: raw owner text. Outputs: a trimmed string, or a validation error when over a limit.
 * Dependencies: StudioError. Side effects: none. Tests: start/text.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";

/** Character limit for typed, pasted, or uploaded source. Over this, the call is refused. */
export const TOPIC_TEXT_MAX = 12_000;

/** A model story concept shorter than this is not a narrative treatment. Owner-typed notes are not held to it. */
export const STORY_CONCEPT_MIN = 400;

/** YouTube's title limit. Applies to model output and to an owner edit. */
export const YOUTUBE_TITLE_MAX = 100;

const STOP_LEAD = /^(please\s+)?(make|create|write|do|give me|i want|i would like|i'd like|let's make|lets make)?\s*(me\s+)?(a|an|the)?\s*(short\s+|quick\s+|45[- ]second\s+)?(video|clip|reel|short)?\s*(about|on|for|that explains|explaining|showing)?\s*/i;

function titleCase(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}

/** Internal project name from the owner's words. Not a public headline. */
export function fallbackTitle(idea: string): string {
  const cleaned = idea.replace(/\s+/g, " ").trim().replace(STOP_LEAD, "").trim();
  const words = (cleaned || idea.trim()).split(" ").slice(0, 7).join(" ");
  const t = words.replace(/[\s.,;:!?\-–—"'“”]+$/g, "").slice(0, 60).trim();
  return titleCase(t) || "New project";
}

/** One line, no label or quotes, at most `max` characters. Empty when unusable. */
export function cleanTitle(raw: string, max = 60): string {
  const line = raw.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? "";
  const t = line.replace(/^(title|name|headline)\s*[:\-–]\s*/i, "").replace(/^["'“”`*#\s]+|["'“”`*\s]+$/g, "").replace(/[\s.!]+$/g, "");
  if (t.length < 2) return "";
  return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, "") : t;
}

/**
 * Accept source text as written. Refuses empty and over-limit input.
 * Does not shorten a long document.
 */
export function acceptSource(raw: string): string {
  const text = raw.replace(/\r\n/g, "\n").trim();
  if (text.length < 3) throw new StudioError("validation", "Enter a topic, paste a story, or upload a text file.");
  if (text.length > TOPIC_TEXT_MAX) {
    throw new StudioError("validation", `That source is ${text.length.toLocaleString()} characters. The limit is ${TOPIC_TEXT_MAX.toLocaleString()}. Shorten it and try again.`);
  }
  return text;
}

/** Null when the line is a usable YouTube title. Does not shorten an over-long edit. */
export function youtubeHeadlineError(raw: string): string | null {
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length < 2) return "Enter a YouTube headline.";
  if (text.length > YOUTUBE_TITLE_MAX) return `YouTube titles must be ${YOUTUBE_TITLE_MAX} characters or fewer. This one is ${text.length}.`;
  return null;
}
