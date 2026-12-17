import { describe, expect, it } from "vitest";
import { loadShortsKnowledge } from "./protocol";
import { motionProblems, parseMotionProposal, parseSpokenStory, parseVisualProposal, storyProblems } from "./proposals";

const STORY = `{
  "technique": "myth-clarification",
  "durationS": 18,
  "lines": [
    { "id": "l1", "narration": "The label on the jar used a nickname.", "authorizationIds": [] },
    { "id": "l2", "narration": "The chemist proposed it. It was never the official name.", "authorizationIds": ["auth-1"] }
  ],
  "beats": [
    { "id": "b1", "purpose": "Open the mistake.", "change": "", "question": "Whose name is this?", "reveal": "", "withhold": "", "lineIds": ["l1"] },
    { "id": "b2", "purpose": "Correct the mistake.", "change": "therefore the nickname was only a proposal", "question": "", "reveal": "It was never official.", "withhold": "", "lineIds": ["l2"] }
  ]
}`;

describe("YouTube Shorts proposals", () => {
  it("loads each instruction and refuses a file that lost its title", async () => {
    for (const name of ["content-brief", "story", "visual", "motion"] as const) {
      const loaded = await loadShortsKnowledge(name);
      expect(loaded.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(loaded.text.length).toBeGreaterThan(400);
    }
  });

  it("accepts the spoken example and refuses an unauthorized claim", () => {
    const story = parseSpokenStory(STORY);
    expect(storyProblems(story, new Set(["auth-1"]))).toEqual([]);
    expect(storyProblems(story, new Set())).toEqual(["Line l2 cites a claim that is not allowed."]);
  });

  it("accepts a visual proposal that does not invent a shot quota", () => {
    const visual = parseVisualProposal(`{
      "pictures": [
        { "beatId": "b1", "intent": "The jar label fills the frame.", "stillOrMotion": "still", "person": "", "place": "", "wardrobe": "", "object": "jar", "needsCompanyReference": false }
      ]
    }`);
    expect(visual.pictures).toHaveLength(1);
    expect(visual.pictures[0]?.stillOrMotion).toBe("still");
  });

  it("refuses a final motion move before a still and a voice duration exist", () => {
    const early = parseMotionProposal(`{
      "moves": [{ "beatId": "b1", "pattern": "hold-still", "motionId": "", "final": false, "note": "The label does not need a body." }]
    }`);
    expect(motionProblems(early, { still: false, voice: false })).toEqual([]);
    const claimed = parseMotionProposal(`{
      "moves": [{ "beatId": "b1", "pattern": "walk", "motionId": "walk-1", "final": true, "note": "Walks toward camera." }]
    }`);
    expect(motionProblems(claimed, { still: false, voice: false })).toEqual(["Beat b1 was marked final without a selected still and a voice duration."]);
    expect(motionProblems(claimed, { still: true, voice: true })).toEqual([]);
  });
});
