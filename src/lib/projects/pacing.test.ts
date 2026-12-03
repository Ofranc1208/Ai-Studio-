import { describe, expect, it } from "vitest";
import { paceProject } from "./pacing";
import { ProjectSchema } from "./schema";

const base = (shots: unknown[], cuts: unknown[] = []) => ProjectSchema.parse({ schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 10, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, shots, edit: { cuts }, createdAt: "t", updatedAt: "t" });

describe("pacing (no cut over 3 s)", () => {
  it("clamps stills, splits a long talking clip into moving <=3 s cuts, keeps the line whole", () => {
    const p = base([{ id: "s1", order: 1, durationS: 5, technique: "still-motion" }, { id: "s2", order: 2, durationS: 7, technique: "talking" }]);
    const r = paceProject(p);
    expect(r.project.shots.find((s) => s.id === "s1")!.durationS).toBe(3);
    expect(r.project.shots.find((s) => s.id === "s2")!.durationS).toBe(7);
    const cuts = r.project.edit.cuts;
    expect(cuts.every((c) => c.durationS <= 3)).toBe(true);
    const talk = cuts.filter((c) => c.shotId === "s2");
    expect(talk).toHaveLength(3);
    expect(talk.reduce((a, c) => a + c.durationS, 0)).toBeCloseTo(7, 5);
    expect(talk.map((c) => c.inS)).toEqual([0, 2.33, 4.66]);
    expect(talk[0]!.zoom).not.toEqual(talk[1]!.zoom);
  });

  it("leaves a paced project untouched", () => {
    const p = base([{ id: "s1", order: 1, durationS: 2, technique: "still-motion" }]);
    const r = paceProject(p);
    expect(r.changed).toEqual([]);
    expect(r.project).toBe(p);
  });
});

describe("writer reference fix", () => {
  it("turns a note in REFERENCE into the placeholder file the cast master replaces", async () => {
    const { fixReferences } = await import("./write-story");
    expect(fixReferences("SHOT 1: a\nREFERENCE: Approved master required; not supplied.\nREFERENCE: file refs/x.png\nREFERENCE: scene abc")).toBe("SHOT 1: a\nREFERENCE: file refs/cast-master.png\nREFERENCE: file refs/x.png\nREFERENCE: scene abc");
  });
});
