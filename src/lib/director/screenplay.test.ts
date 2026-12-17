import { describe, expect, it } from "vitest";
import { planFromDirector } from "@/lib/director/apply";
import type { DirectorDoc } from "@/lib/director/parse";
import { ProjectSchema } from "@/lib/projects/schema";
import { reviewScript } from "@/lib/projects/script-review";
import { storySheet } from "@/lib/projects/story-sheet";

const line = { id: "L1", speaker: "maya", narration: "I can't stop thinking about tomorrow.", voiceDirection: "quiet" };

function project() {
  return ProjectSchema.parse({
    schema: "studio.project.v1", id: "p", displayName: "P", createdAt: "t", updatedAt: "t",
    format: { durationS: 8, width: 1080, height: 1920, fps: 30, maxCutS: 3 },
    script: { lines: [line] },
    shots: [{ id: "s1", order: 1, durationS: 3, technique: "talking", beat: "B1", lineIds: ["L1"], imagePrompt: "Her face.", motionPrompt: "She speaks one short line at a natural pace.", onScreenText: "", camera: { size: "close-up", angle: "", move: "" }, audio: { kind: "voiceTake", id: "v", file: "takes/l1.wav" }, startImage: { kind: "file", id: null, file: "shots/s1.png" } }],
  });
}

const doc: DirectorDoc = {
  project: {}, hookOptions: [], claims: [],
  lines: [{ ...line, narration: "A rewritten line the plan must not apply." }],
  shots: [], storyScenes: [],
  beats: [{ id: "B1", purpose: "The worry starts.", change: "Tomorrow takes over.", question: "Will she notice the light?", reveal: "She is stuck on tomorrow.", withhold: "The light.", lineIds: ["L1"] }],
  cuts: null, errors: [], warnings: [], unknown: [], ignoredLines: 0,
};

describe("an approved screenplay survives planning", () => {
  it("keeps the spoken words and stores the beats", () => {
    const approved = reviewScript(project(), { decision: "approve", by: "Oscar" }, "t2");
    const { input, summary } = planFromDirector(approved, doc, "t3");
    expect(summary.screenplayKept).toBe(true);
    expect(summary.scriptApprovalReset).toBe(false);
    const script = input.script!;
    expect(script.lines?.[0]).toMatchObject(line);
    expect(script.approval!.status).toBe("approved");
    expect(input.beats![0]).toMatchObject({ id: "B1", purpose: "The worry starts.", lineIds: ["L1"] });
    expect(doc.warnings.join(" ")).toMatch(/Approved screenplay kept/);
  });

  it("shows the saved lines on the sheet, including a later edit", () => {
    const saved = project();
    saved.beats = [{ id: "B1", purpose: "The worry starts.", change: "Tomorrow takes over.", question: "Will she notice the light?", reveal: "", withhold: "", lineIds: ["L1"] }];
    const voice = new Map([["takes/l1.wav", 2.58]]);
    const first = storySheet(saved, voice);
    expect(first[0]!.lines[0]!.narration).toBe(line.narration);
    expect(first[0]!.lines[0]!.voiceS).toBe(2.58);
    expect(first[0]!.shots[0]!.thumb).toBe("/api/projects/p/media/shots/s1.png");
    expect(first[0]!.shots[0]!.motionPrompt).toContain("one short line");
    const edited = { ...saved, script: { lines: [{ ...line, narration: "I keep thinking about this morning." }] } };
    expect(storySheet(edited, voice)[0]!.lines[0]!.narration).toBe("I keep thinking about this morning.");
  });

  it("keeps a YouTube Shorts story before it is approved", () => {
    const current = project();
    current.script.source = "youtube-shorts";
    const { input, summary } = planFromDirector(current, doc, "t4");
    expect(summary.screenplayKept).toBe(true);
    expect(input.script?.lines?.[0]?.narration).toBe(line.narration);
    expect(input.shots).toEqual(current.shots);
    expect(input.beats).toEqual(current.beats);
  });
});
