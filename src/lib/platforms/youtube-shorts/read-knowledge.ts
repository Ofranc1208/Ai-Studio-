/**
 * Low-level reader for one YouTube Shorts instruction file.
 * Purpose: read a file the caller already chose and refuse it when the title line is missing.
 * Inputs: an absolute path and the title that file must contain.
 * Outputs: the text and its sha256.
 * Dependencies: the filesystem.
 * Side effects: reads one file.
 * Consumers: each Shorts department's own loader.
 * Must not: choose which department or which instruction to load.
 * Tests: head-of-story/independence.test.ts.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";

export async function readInstruction(file: string, title: string): Promise<{ text: string; sha256: string }> {
  let text = "";
  try {
    text = await readFile(file, "utf8");
  } catch {
    throw new StudioError("validation", "The YouTube Shorts methodology could not be read. No model call was sent.");
  }
  if (!text.includes(title)) {
    throw new StudioError("validation", "The YouTube Shorts methodology is not the expected protocol. No model call was sent.");
  }
  return { text, sha256: createHash("sha256").update(text).digest("hex") };
}
