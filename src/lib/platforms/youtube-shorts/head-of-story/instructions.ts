/**
 * Head of Story instruction selection.
 * Purpose: load the content brief or the spoken-story instruction, and nothing else.
 * Inputs: which of this department's two files is needed.
 * Outputs: the instruction text and its sha256.
 * Dependencies: the shared file reader.
 * Side effects: reads one file.
 * Consumers: the brief and the spoken story.
 * Must not: load visual direction, motion direction, the writer pack, or the Director prompt.
 * Tests: independence.test.ts.
 */
import path from "node:path";
import { readInstruction } from "../read-knowledge";

const DIR = path.join(process.cwd(), "src/lib/platforms/youtube-shorts/head-of-story/instructions");

export function loadContentBriefInstruction() {
  return readInstruction(path.join(DIR, "content-brief.md"), "YouTube Shorts content brief");
}

export function loadSpokenStoryInstruction() {
  return readInstruction(path.join(DIR, "story.md"), "YouTube Shorts spoken story");
}
