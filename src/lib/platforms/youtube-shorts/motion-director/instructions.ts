/**
 * Motion Director instruction selection.
 * Purpose: load the motion instruction only.
 * Inputs: none.
 * Outputs: the instruction text and its sha256.
 * Dependencies: the shared file reader.
 * Side effects: reads one file.
 * Consumers: the motion proposal.
 * Must not: load the spoken-story or visual instructions.
 * Tests: the cross-department Shorts fixture.
 */
import path from "node:path";
import { readInstruction } from "../read-knowledge";

export function loadMotionInstruction() {
  return readInstruction(
    path.join(process.cwd(), "src/lib/platforms/youtube-shorts/motion-director/instructions/motion.md"),
    "YouTube Shorts motion direction",
  );
}
