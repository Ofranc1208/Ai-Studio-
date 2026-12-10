/**
 * The story the title step and Sol read.
 * An empty field is not a story. Length is not completeness: a short owner-written story is still the story.
 */
import { StudioError } from "@/lib/comfy/errors";
import { TOPIC_TEXT_MAX } from "./text";

export function resolveExploreSource(raw: string): string {
  const trimmed = raw.replace(/\r\n/g, "\n").trim();
  if (trimmed.length >= 3) {
    if (trimmed.length > TOPIC_TEXT_MAX) {
      throw new StudioError("validation", `That source is ${trimmed.length.toLocaleString()} characters. The limit is ${TOPIC_TEXT_MAX.toLocaleString()}. Shorten it and try again.`);
    }
    return trimmed;
  }
  throw new StudioError("validation", "Write or paste a story before generating titles.");
}
