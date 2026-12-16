/**
 * The YouTube Shorts professional instruction.
 * Purpose: load the compact runtime protocol and its version.
 * Inputs: docs/reference/14-youtube-shorts-content-brief.md.
 * Outputs: the instruction text and its sha256.
 * Dependencies: the protocol file.
 * Side effects: reads one file.
 * Consumers: the Shorts brief context.
 * Must not: load the Master Brief protocol, the writer pack, or the Director prompt.
 * Tests: youtube-shorts.test.ts.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";

const FILE = path.join(process.cwd(), "docs/reference/14-youtube-shorts-content-brief.md");

export async function shortsProtocol(): Promise<{ text: string; sha256: string }> {
  let text = "";
  try {
    text = await readFile(FILE, "utf8");
  } catch {
    throw new StudioError("validation", "The YouTube Shorts methodology could not be read. No model call was sent.");
  }
  if (!text.includes("YouTube Shorts content brief")) {
    throw new StudioError("validation", "The YouTube Shorts methodology is not the Shorts protocol. No model call was sent.");
  }
  return { text, sha256: createHash("sha256").update(text).digest("hex") };
}
