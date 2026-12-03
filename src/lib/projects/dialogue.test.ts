import { describe, expect, it } from "vitest";
import { MAX_TALK_S, speechSeconds, splitScript, splitSpoken, splitTalkingShots } from "./dialogue";
import { ProjectSchema } from "./schema";

const long = "Is the cheapest air fryer really cheapest? First, pick the model you actually want. Now compare that exact model across stores, but the listed price isn't the whole picture, so check the checkout total including any shipping or other applicable fees. Those extra charges add up. Find the best price at Zynava.";

describe("short spoken lines", () => {
  it("splits narration into lines of about 8 words without losing words", () => {
    const parts = splitSpoken(long);
    expect(parts.length).toBeGreaterThan(5);
    expect(parts.every((p) => p.split(" ").length <= 11)).toBe(true);
    expect(parts.join(" ").replace(/\s+/g, " ")).toBe(long);
  });

  it("splits the script and a long talking shot into short consecutive talking shots; cuts follow", () => {
    const p = ProjectSchema.parse({
      schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, createdAt: "t", updatedAt: "t",
      script: { lines: [{ id: "L1", narration: long }] },
      shots: [{ id: "s01", order: 1, durationS: 46, technique: "talking", lineIds: ["L1"], refs: { characterId: "diego" } }, { id: "s02", order: 2, durationS: 2, technique: "still-motion" }],
      edit: { cuts: [{ shotId: "s01", inS: 0, durationS: 3 }, { shotId: "s02", inS: 0, durationS: 2 }, { shotId: "s01", inS: 10, durationS: 3 }] },
    });
    const a = splitScript(p);
    expect(a.changed).toBe(true);
    expect(a.project.script.lines.map((l) => l.id).slice(0, 2)).toEqual(["L1-1", "L1-2"]);
    expect(a.project.shots[0]!.lineIds.length).toBe(a.project.script.lines.length);
    const b = splitTalkingShots(a.project);
    const talk = b.project.shots.filter((s) => s.technique === "talking");
    expect(talk.length).toBeGreaterThan(1);
    expect(talk.every((s) => s.durationS <= MAX_TALK_S + 0.01 && s.refs.characterId === "diego")).toBe(true);
    expect(talk.map((s) => s.lineIds).flat()).toEqual(a.project.script.lines.map((l) => l.id));
    expect(b.project.shots.map((s) => s.order)).toEqual(b.project.shots.map((_, i) => i + 1));
    const moved = b.project.edit.cuts[2]!;
    expect(moved.shotId).not.toBe("s01");
    expect(moved.inS).toBeLessThan(10);
    expect(speechSeconds("one two three")).toBeCloseTo(1.55, 2);
  });
});

describe("refit talking cuts", () => {
  it("replaces a talking shot's stale cuts with one cut over the take", async () => {
    const { refitTalkingCuts } = await import("./dialogue");
    const p = ProjectSchema.parse({
      schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, createdAt: "t", updatedAt: "t",
      shots: [{ id: "t", order: 1, durationS: 7.4, technique: "talking" }, { id: "b", order: 2, durationS: 2, technique: "still-motion" }],
      edit: { cuts: [{ shotId: "t", inS: 0, durationS: 3 }, { shotId: "t", inS: 3, durationS: 2 }, { shotId: "b", inS: 0, durationS: 2 }] },
    });
    const r = refitTalkingCuts(p, ["t"]);
    expect(r.edit.cuts.map((c) => [c.shotId, c.durationS])).toEqual([["t", 7.4], ["b", 2]]);
  });
});
