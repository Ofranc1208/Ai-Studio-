import { describe, expect, it } from "vitest";
import { loadVisualInstruction } from "./visual-director/instructions";
import { parseVisualProposal } from "./visual-director/contract";
import { loadMotionInstruction } from "./motion-director/instructions";
import { motionProblems, parseMotionProposal } from "./motion-director/contract";

describe("YouTube Shorts department instructions", () => {
  it("loads the visual and motion instructions from their own departments", async () => {
    const visual = await loadVisualInstruction();
    const motion = await loadMotionInstruction();
    expect(visual.text).toContain("YouTube Shorts visual direction");
    expect(motion.text).toContain("YouTube Shorts motion direction");
    const pictures = parseVisualProposal(`{ "pictures": [{ "beatId": "b1", "shotIds": ["s01"], "intent": "The label fills the frame.", "framing": "Close on the label, eye level, light from the left.", "stillOrMotion": "still", "person": "", "place": "", "wardrobe": "", "object": "a jar", "personNeed": "none", "placeNeed": "none", "wardrobeNeed": "none", "objectNeed": "create", "needsCompanyReference": false }] }`);
    expect(pictures.pictures).toHaveLength(1);
    const early = parseMotionProposal(`{ "moves": [{ "beatId": "b1", "pattern": "hold-still", "motionId": "", "final": false, "note": "The label does not need a body." }] }`);
    expect(motionProblems(early, { still: false, voice: false })).toEqual([]);
    const claimed = parseMotionProposal(`{ "moves": [{ "beatId": "b1", "pattern": "walk", "motionId": "walk-1", "final": true, "note": "Walks toward camera." }] }`);
    expect(motionProblems(claimed, { still: false, voice: false })[0]).toMatch(/final/);
  });
});
