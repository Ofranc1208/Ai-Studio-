/**
 * YouTube Shorts professional instructions.
 * Purpose: load one compact runtime file and its version.
 * Inputs: the knowledge name. Not the shared reference library.
 * Outputs: the instruction text and its sha256.
 * Dependencies: the knowledge files.
 * Side effects: reads one file.
 * Consumers: the Shorts brief, story, visual, and motion calls.
 * Must not: load the Master Brief protocol, the writer pack, or the Director prompt.
 * Tests: proposals.test.ts.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";

const DIR = path.join(process.cwd(), "src/components/creative-studio/platforms/youtube-shorts/knowledge");

export const SHORTS_KNOWLEDGE = {
  "content-brief": { file: "content-brief.md", title: "YouTube Shorts content brief" },
  story: { file: "story.md", title: "YouTube Shorts spoken story" },
  visual: { file: "visual.md", title: "YouTube Shorts visual direction" },
  motion: { file: "motion.md", title: "YouTube Shorts motion direction" },
} as const;

export type ShortsKnowledgeName = keyof typeof SHORTS_KNOWLEDGE;

export async function loadShortsKnowledge(name: ShortsKnowledgeName): Promise<{ text: string; sha256: string }> {
  const spec = SHORTS_KNOWLEDGE[name];
  let text = "";
  try {
    text = await readFile(path.join(DIR, spec.file), "utf8");
  } catch {
    throw new StudioError("validation", "The YouTube Shorts methodology could not be read. No model call was sent.");
  }
  if (!text.includes(spec.title)) {
    throw new StudioError("validation", "The YouTube Shorts methodology is not the expected protocol. No model call was sent.");
  }
  return { text, sha256: createHash("sha256").update(text).digest("hex") };
}

export function shortsProtocol(): Promise<{ text: string; sha256: string }> {
  return loadShortsKnowledge("content-brief");
}
