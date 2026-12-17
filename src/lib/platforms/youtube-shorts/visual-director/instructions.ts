/**
 * Visual Director instruction selection.
 * Purpose: load the visual instruction only.
 * Inputs: none.
 * Outputs: the instruction text and its sha256.
 * Dependencies: the shared file reader.
 * Side effects: reads one file.
 * Consumers: the visual proposal.
 * Must not: load the spoken-story or motion instructions.
 * Tests: the cross-department Shorts fixture.
 */
import path from "node:path";
import { readInstruction } from "../read-knowledge";

export function loadVisualInstruction() {
  return readInstruction(
    path.join(process.cwd(), "src/lib/platforms/youtube-shorts/visual-director/instructions/visual.md"),
    "YouTube Shorts visual direction",
  );
}
