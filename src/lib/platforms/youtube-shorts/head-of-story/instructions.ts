/**
 * Head of Story instruction selection.
 * Purpose: load the content brief or the spoken-story instruction, and nothing else.
 * Inputs: the content-brief pair, or the spoken-story file.
 * Outputs: the instruction text and its sha256.
 * Dependencies: the shared file reader.
 * Side effects: reads the methodology with the content brief, or the methodology with the spoken-story file.
 * Consumers: the brief and the spoken story.
 * Must not: load visual direction, motion direction, the writer pack, or the Director prompt.
 * Tests: independence.test.ts.
 */
import { createHash } from "node:crypto";
import path from "node:path";
import { readInstruction } from "../read-knowledge";

const DIR = path.join(process.cwd(), "src/lib/platforms/youtube-shorts/head-of-story/instructions");

/** Permanent method plus the Content Brief operation. */
export async function loadContentBriefInstruction() {
  return loadPair("content-brief.md", "YouTube Shorts content brief");
}

/** Permanent method plus the spoken-story operation. The Content Brief operation is not included. */
export async function loadSpokenStoryInstruction() {
  return loadPair("story.md", "YouTube Shorts spoken story");
}

async function loadPair(operationFile: string, operationTitle: string) {
  const [method, operation] = await Promise.all([
    readInstruction(path.join(DIR, "methodology.md"), "Head of Story methodology"),
    readInstruction(path.join(DIR, operationFile), operationTitle),
  ]);
  const text = `${method.text.trim()}\n\n${operation.text.trim()}\n`;
  return { text, sha256: createHash("sha256").update(text).digest("hex") };
}
