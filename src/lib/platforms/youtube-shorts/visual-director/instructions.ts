/**
 * Visual Director instruction selection.
 * Purpose: load the permanent method and the visual assignment, and nothing else.
 * Inputs: none.
 * Outputs: the instruction text and its sha256.
 * Dependencies: the shared file reader.
 * Side effects: reads two files.
 * Consumers: the visual proposal.
 * Must not: load the spoken-story, content-brief, or motion instructions.
 * Tests: the cross-department Shorts fixture.
 */
import { createHash } from "node:crypto";
import path from "node:path";
import { readInstruction } from "../read-knowledge";

const DIR = path.join(process.cwd(), "src/lib/platforms/youtube-shorts/visual-director/instructions");

export async function loadVisualInstruction() {
  const [method, operation] = await Promise.all([
    readInstruction(path.join(DIR, "methodology.md"), "Visual Director methodology"),
    readInstruction(path.join(DIR, "visual.md"), "YouTube Shorts visual direction"),
  ]);
  const text = `${method.text.trim()}\n\n${operation.text.trim()}\n`;
  return { text, sha256: createHash("sha256").update(text).digest("hex") };
}
