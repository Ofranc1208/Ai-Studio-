import { describe, expect, it } from "vitest";
import { parseDirector } from "./parse";

/** A MarketMonth master-prompt paste block (Phase 2, section E), unchanged. */
const MM_SCENE_1 = `SCENE 1

VISUAL PROMPT
A woman sits at a kitchen counter in warm morning light, holding a plain amber bottle.
Recurring character: same woman, green linen blouse.
Premium photorealistic vertical 9:16 composition.

NARRATION
You take vitamin D every morning and assume you're doing it right.

ON-SCREEN TEXT
DOING IT
RIGHT?

ASSET TYPE
image`;

const STUDIO = `Some research notes the Director wrote first.
Score: 92/100

BEGIN STUDIO BLOCKS

PROJECT
ID: Vit D Test
TITLE: Vitamin D test
BRAND: zynava
DURATION: 6
SIZE: 1080x1920
FPS: 30
MAX CUT: 3
HOOK: 2

HOOK OPTIONS
1. Sunny window, all morning. Making vitamin D?
2. You sat in the sun all morning. Your skin made zero vitamin D.
3. Three vitamin D guesses. Most people miss all three.

CLAIM C1
STATUS: VERIFIED
SOURCE: NIH ODS Health Professional fact sheet
TEXT
UVB does not pass through window glass.

LINE L1
SPEAKER: p4
NARRATION
Sunny window, all morning.
Are you making any vitamin D?
VOICE DIRECTION
Curious, calm.

SHOT 1: s01-hook
BEAT: Trigger
TECHNIQUE: talking
DURATION: 4
LINES: L1
CLAIMS: C1
CHARACTER: zynava-p4-presenter
FRAMING: medium close-up
ANGLE: eye level
MOVE: slow push 1.00-1.06
RECIPE: qwen-image-edit-2511-reference
SEED: 2202
MUST KEEP: green blouse; hair parted in the middle
IMAGE PROMPT
She sits by a sunny window, squinting into the light.
Narration should feel natural here.
MOTION PROMPT
Calm, small head turn toward the window, hands still.
ON-SCREEN TEXT
MAKING VITAMIN D?

SHOT 2: s02-window
TECHNIQUE: still-motion
DURATION: 2
FRAMING: wide
IMAGE PROMPT
Sunlit window, rays across a wooden table. No people.
OVERLAY DESIGN NOTES
Big yellow title top third.

EDIT
s01-hook 0-1.5 text: MAKING / VITAMIN D?
s02-window 0-2 zoom 1.00-1.06
s01-hook 3.5-4

END STUDIO BLOCKS
F. FINAL PRODUCTION MAP
Image scenes: 2`;

describe("parseDirector: MarketMonth SCENE blocks (ported cases)", () => {
  it("parses the four canonical sections; narration becomes the scene's own line", () => {
    const d = parseDirector(MM_SCENE_1);
    expect(d.errors).toEqual([]);
    const s = d.shots[0]!;
    expect(s.technique).toBe("still-motion");
    expect(s.imagePrompt).toMatch(/^A woman sits/);
    expect(s.imagePrompt).toMatch(/Recurring character: same woman/); // stays in the visual prompt
    expect(s.onScreenText).toBe("DOING IT\nRIGHT?");
    expect(d.lines[0]!.narration).toBe("You take vitamin D every morning and assume you're doing it right.");
    expect(s.lineIds).toEqual([d.lines[0]!.id]);
    expect(s.durationS).toBeGreaterThanOrEqual(2);
    expect(d.warnings.join("\n")).toMatch(/estimated/);
  });

  it("maps VOICE DIRECTION separately and keeps narration spoken-only", () => {
    const d = parseDirector(`${MM_SCENE_1}\n\nVOICE DIRECTION\nWarm, unhurried.`);
    expect(d.lines[0]!.voiceDirection).toBe("Warm, unhurried.");
    expect(d.lines[0]!.narration).not.toMatch(/Warm/);
  });

  it("parses CRLF and LF identically", () => {
    expect(parseDirector(MM_SCENE_1.replace(/\n/g, "\r\n")).shots).toEqual(parseDirector(MM_SCENE_1).shots);
  });

  it("accepts optional heading colons, ON SCREEN TEXT and MOTION INSTRUCTIONS aliases, and markdown decoration", () => {
    const d = parseDirector(`**SCENE 2**\n### VISUAL PROMPT:\nA plate.\nON SCREEN TEXT:\nNOPE\nASSET TYPE:\nvideo\nMOTION INSTRUCTIONS\nslow push`);
    expect(d.errors).toEqual([]);
    expect(d.shots[0]!).toMatchObject({ order: 2, technique: "broll-i2v", imagePrompt: "A plate.", onScreenText: "NOPE", motionPrompt: "slow push" });
  });

  it("fails on an invalid ASSET TYPE", () => {
    expect(parseDirector(MM_SCENE_1.replace(/image$/, "gif")).errors.join("\n")).toMatch(/ASSET TYPE must be "image" or "video"/);
  });

  it("fails a video shot without a motion prompt; an image shot needs none", () => {
    expect(parseDirector(MM_SCENE_1.replace(/image$/, "video")).errors.join("\n")).toMatch(/needs a MOTION PROMPT/);
    expect(parseDirector(MM_SCENE_1).errors).toEqual([]);
  });

  it("allows an empty ON-SCREEN TEXT and a paste without it", () => {
    expect(parseDirector(MM_SCENE_1.replace("DOING IT\nRIGHT?", "")).shots[0]!.onScreenText).toBe("");
    expect(parseDirector(MM_SCENE_1.replace("ON-SCREEN TEXT\nDOING IT\nRIGHT?\n", "")).shots[0]!.onScreenText).toBe("");
  });

  it("does not contaminate fields with OVERLAY DESIGN NOTES; reports them", () => {
    const d = parseDirector(`${MM_SCENE_1}\nOVERLAY DESIGN NOTES\nYellow 120px title.`);
    expect(JSON.stringify(d.shots)).not.toMatch(/Yellow 120px/);
    expect(d.unknown.join("\n")).toMatch(/OVERLAY DESIGN NOTES/);
  });

  it("a CHARACTER sub-head inside an open MOTION field stays in that field", () => {
    const d = parseDirector(`SCENE 1\nASSET TYPE: video\nMOTION PROMPT\nShe turns.\nCHARACTER CONTINUITY:\nSame blouse.\nNARRATION\nHi.`);
    expect(d.shots[0]!.motionPrompt).toBe("She turns.\nCHARACTER CONTINUITY:\nSame blouse.");
  });

  it("a stand-alone CHARACTER section is reported and dropped (actors are records)", () => {
    const d = parseDirector(`CHARACTER\nA woman in her 30s.\n\n${MM_SCENE_1}`);
    expect(JSON.stringify(d.shots)).not.toMatch(/30s/);
    expect(d.ignoredLines).toBeGreaterThan(0);
  });

  it("does not treat body words like narration as headings", () => {
    const d = parseDirector(MM_SCENE_1.replace("Premium photorealistic", "narration plays over this\nPremium photorealistic"));
    expect(d.shots[0]!.imagePrompt).toMatch(/narration plays over this/);
  });

  it("refuses a paste with no blocks", () => {
    expect(parseDirector("just some text").errors.join("\n")).toMatch(/No Director blocks/);
  });
});

describe("parseDirector: Studio document", () => {
  const d = parseDirector(STUDIO);

  it("reads only between BEGIN/END STUDIO BLOCKS", () => {
    expect(d.errors).toEqual([]);
    expect(JSON.stringify(d)).not.toMatch(/FINAL PRODUCTION MAP|92\/100/);
  });

  it("reads project, hook options (HOOK: 2 picks option 2 later), claims with sources and lines", () => {
    expect(d.project).toMatchObject({ id: "vit-d-test", displayName: "Vitamin D test", brandId: "zynava", durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3, hook: "2" });
    expect(d.hookOptions).toHaveLength(3);
    expect(d.claims[0]).toEqual({ id: "C1", text: "UVB does not pass through window glass.", source: "NIH ODS Health Professional fact sheet", status: "VERIFIED" });
    expect(d.lines[0]).toEqual({ id: "L1", speaker: "p4", narration: "Sunny window, all morning.\nAre you making any vitamin D?", voiceDirection: "Curious, calm." });
  });

  it("reads the per-shot spec", () => {
    const s = d.shots[0]!;
    expect(s).toMatchObject({ id: "s01-hook", order: 1, beat: "Trigger", technique: "talking", durationS: 4, lineIds: ["L1"], claimIds: ["C1"], camera: { size: "medium close-up", angle: "eye level", move: "slow push 1.00-1.06" }, refs: { characterId: "zynava-p4-presenter" }, recipeId: "qwen-image-edit-2511-reference", seed: 2202, mustKeep: ["green blouse", "hair parted in the middle"], onScreenText: "MAKING VITAMIN D?" });
    expect(s.imagePrompt).toBe("She sits by a sunny window, squinting into the light.\nNarration should feel natural here.");
    expect(d.shots[1]!.imagePrompt).not.toMatch(/yellow/i);
  });

  it("reads EDIT cuts with zoom and text; checks lip-sync in-points and presenter time", () => {
    expect(d.cuts).toEqual([
      { shotId: "s01-hook", inS: 0, durationS: 1.5, zoom: [1, 1], focus: [0.5, 0.5], focusTo: null, text: "MAKING\nVITAMIN D?" },
      { shotId: "s02-window", inS: 0, durationS: 2, zoom: [1, 1.06], focus: [0.5, 0.5], focusTo: null, text: "" },
      { shotId: "s01-hook", inS: 3.5, durationS: 0.5, zoom: [1, 1], focus: [0.5, 0.5], focusTo: null, text: "" },
    ]);
    expect(d.warnings.join("\n")).not.toMatch(/lips will drift/);
    expect(d.warnings.join("\n")).toMatch(/EDIT runs 4.00s; PROJECT DURATION is 6s/);
    const wrong = parseDirector(STUDIO.replace("s01-hook 3.5-4", "s01-hook 1.5-2"));
    expect(wrong.warnings.join("\n")).toMatch(/in 1.5s, but the speaker.s audio is at 3.5s/);
    const long = parseDirector(STUDIO.replace("s01-hook 0-1.5 text", "s01-hook 0-3.5 text"));
    expect(long.warnings.join("\n")).toMatch(/presenter on screen 3.5s/);
  });

  it("warns on fewer than 3 hooks, unverified claims and adjacent same setups", () => {
    const w = parseDirector(STUDIO.replace(/3\. Three[^\n]*\n/, "").replace("STATUS: VERIFIED", "STATUS: QUALIFIED").replace("FRAMING: wide", "FRAMING: medium close-up\nCHARACTER: zynava-p4-presenter").replace("TECHNIQUE: still-motion", "TECHNIQUE: talking\nMOTION PROMPT\nnod").replace(/EDIT[\s\S]*?(?=END STUDIO)/, "")).warnings.join("\n");
    expect(w).toMatch(/HOOK OPTIONS: 2 given/);
    expect(w).toMatch(/CLAIM C1 is QUALIFIED/);
    expect(w).toMatch(/same setup as shot 1/);
  });

  it("fails closed on unknown lines/claims, missing duration, bad technique and duplicate ids", () => {
    const e = (t: string) => parseDirector(t).errors.join("\n");
    expect(e(STUDIO.replace("LINES: L1", "LINES: L9"))).toMatch(/unknown line L9/);
    expect(e(STUDIO.replace("CLAIMS: C1", "CLAIMS: C7"))).toMatch(/unknown claim C7/);
    expect(e(STUDIO.replace("CLAIMS: C1", "CLAIMS: NONE"))).toBe(e(STUDIO.replace("CLAIMS: C1", "")));
    expect(e(STUDIO.replace("DURATION: 2\n", ""))).toMatch(/SHOT 2: DURATION is required/);
    expect(e(STUDIO.replace("TECHNIQUE: still-motion", "TECHNIQUE: cartoon"))).toMatch(/TECHNIQUE must be one of/);
    expect(e(STUDIO.replace("SHOT 2: s02-window", "SHOT 2: s01-hook"))).toMatch(/Duplicate shot id s01-hook/);
    expect(e(STUDIO.replace("s02-window 0-2 zoom", "s02-window 2-1 zoom"))).toMatch(/out must be after in/);
  });

  it("drops template comments in values and reads REFERENCE", () => {
    const d = parseDirector(`PROJECT
ID: ref-test
TITLE: Ref test
DURATION: 4         (seconds)

SHOT 1: s01-a
TECHNIQUE: still-motion
DURATION: 4         (seconds of media)
RECIPE: qwen-image-edit-2511-reference   (presenter)
REFERENCE: refs/p4-master-portrait.png
IMAGE PROMPT
A window.
`);
    expect(d.errors).toEqual([]);
    expect(d.shots[0]!.durationS).toBe(4);
    expect(d.shots[0]!.recipeId).toBe("qwen-image-edit-2511-reference");
    expect(d.shots[0]!.referenceFile).toBe("refs/p4-master-portrait.png");
  });

  it("the Vitamin D v2 example in docs parses with no errors or warnings", async () => {
    const { readFileSync } = await import("node:fs");
    const d = parseDirector(readFileSync("docs/06-production/examples/vitamin-d-v2.director.txt", "utf8"));
    expect(d.errors).toEqual([]);
    expect(d.warnings).toEqual([]);
    expect([d.shots.length, d.cuts?.length, d.hookOptions.length]).toEqual([20, 31, 3]);
  });
});
