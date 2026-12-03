import { describe, expect, it } from "vitest";
import { MAX_TALK_S, speechSeconds, splitScript, splitSpoken, splitTalkingShots } from "./dialogue";
import { ProjectSchema } from "./schema";

const long = "Is the cheapest air fryer really cheapest? First, pick the model you actually want. Now compare that exact model across stores, but the listed price isn't the whole picture, so check the checkout total including any shipping or other applicable fees. Those extra charges add up. Find the best price at Zynava.";

describe("short spoken lines", () => {
  it("splits narration into whole spoken sentences (long ones at phrase boundaries) without losing words", () => {
    const parts = splitSpoken(long);
    expect(parts.length).toBeGreaterThan(4);
    expect(parts.every((p) => p.split(" ").length <= 18)).toBe(true);
    expect(parts[0]).toBe("Is the cheapest air fryer really cheapest?");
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

describe("voice-first edit", () => {
  it("removes silence between talking shots and keeps every cut <= 3 s with the closing card last", async () => {
    const { voiceFirstCuts, voiceGaps } = await import("./dialogue");
    const take = (f: string) => ({ kind: "voiceTake" as const, id: "v", file: f });
    const p = ProjectSchema.parse({
      schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, createdAt: "t", updatedAt: "t",
      shots: [
        { id: "t1", order: 1, durationS: 5.4, technique: "talking", audio: take("a.wav") },
        { id: "b1", order: 2, durationS: 2.2, technique: "still-motion" },
        { id: "t2", order: 3, durationS: 7.4, technique: "talking", audio: take("b.wav") },
        { id: "g1", order: 4, durationS: 2, technique: "graphic" },
        { id: "end", order: 5, durationS: 2, technique: "graphic" },
      ],
      edit: { cuts: [{ shotId: "t1", inS: 0, durationS: 5.4 }, { shotId: "b1", inS: 0, durationS: 2.2 }, { shotId: "g1", inS: 0, durationS: 2 }, { shotId: "t2", inS: 0, durationS: 7.4 }, { shotId: "end", inS: 0, durationS: 2 }] },
    });
    expect(voiceGaps(p)).toBeCloseTo(4.2, 1);
    const r = voiceFirstCuts(p);
    expect(voiceGaps(r)).toBe(0);
    expect(r.edit.cuts.every((c) => c.durationS <= 3.001)).toBe(true);
    expect(r.edit.cuts.at(-1)!.shotId).toBe("end");
    expect(r.edit.cuts.map((c) => c.shotId)).toEqual(["t1", "b1", "t2", "g1", "t2", "end"]);
    expect(r.edit.cuts[2]!.inS).toBe(0);
    expect(r.edit.cuts[4]!.inS).toBeCloseTo(4.94, 2);
    const total = r.edit.cuts.reduce((a, c) => a + c.durationS, 0);
    expect(total).toBeCloseTo(5.4 + 7.4 + 2, 1);
  });
});

describe("fit cuts to clips", () => {
  it("trims the last window so it never reads past the clip", async () => {
    const { fitCutsToClips } = await import("./dialogue");
    const p = ProjectSchema.parse({
      schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, createdAt: "t", updatedAt: "t",
      shots: [{ id: "t", order: 1, durationS: 5.42, technique: "talking" }, { id: "b", order: 2, durationS: 2, technique: "still-motion" }],
      edit: { cuts: [{ shotId: "t", inS: 0, durationS: 2.71 }, { shotId: "b", inS: 0, durationS: 2 }, { shotId: "t", inS: 2.71, durationS: 2.71 }] },
    });
    const r = fitCutsToClips(p, { t: 5.373 });
    expect(r.edit.cuts[0]!.durationS).toBe(2.71);
    expect(r.edit.cuts[2]!.durationS).toBe(2.62);
    expect(fitCutsToClips(r, { t: 5.373 })).toBe(r);
  });
});

describe("fit still lengths", () => {
  it("raises a still's length to its longest cutaway, capped at 3 s", async () => {
    const { fitStillLengths } = await import("./dialogue");
    const p = ProjectSchema.parse({
      schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, createdAt: "t", updatedAt: "t",
      shots: [{ id: "b", order: 1, durationS: 2.2, technique: "still-motion" }, { id: "g", order: 2, durationS: 2, technique: "graphic" }],
      edit: { cuts: [{ shotId: "b", inS: 0, durationS: 2.72 }, { shotId: "g", inS: 0, durationS: 1.5 }] },
    });
    const r = fitStillLengths(p);
    expect(r.shots.map((s) => s.durationS)).toEqual([2.72, 2]);
    expect(fitStillLengths(r)).toBe(r);
  });
});

describe("talking framing", () => {
  it("gives later talking shots without a picture a different camera framing", async () => {
    const { varyTalkingFraming, TALK_FRAMINGS } = await import("./dialogue");
    const p = ProjectSchema.parse({
      schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, createdAt: "t", updatedAt: "t",
      shots: [
        { id: "a", order: 1, durationS: 3, technique: "talking", imagePrompt: "Diego at the counter." },
        { id: "b", order: 2, durationS: 3, technique: "talking", imagePrompt: "Diego at the counter." },
        { id: "c", order: 3, durationS: 3, technique: "talking", imagePrompt: "Diego at the counter." },
      ],
    });
    const r = varyTalkingFraming(p);
    expect(r.project.shots[0]!.imagePrompt).toBe("Diego at the counter.");
    expect(r.project.shots[1]!.imagePrompt).toContain(TALK_FRAMINGS[1].text);
    expect(r.project.shots[2]!.imagePrompt).toContain(TALK_FRAMINGS[2].text);
    expect(varyTalkingFraming(r.project).changed).toEqual([]);
  });

  it("talking windows cut at speech pauses, else evenly, never over the cut limit", async () => {
    const { pauseWindows } = await import("./dialogue");
    expect(pauseWindows(7.5, 3)).toEqual([2.5, 2.5, 2.5]);
    const w = pauseWindows(7.5, 3, [1.2, 2.4, 4.1, 6.9]);
    expect(w[0]).toBe(2.4);
    expect(w.every((x) => x <= 3 && x >= 0.6)).toBe(true);
    expect(Math.round(w.reduce((a, b) => a + b, 0) * 100) / 100).toBe(7.5);
    expect(pauseWindows(2.5, 3, [1])).toEqual([2.5]);
  });

  it("product shots without a still rotate staging; made stills are left alone", async () => {
    const { varyBrollStaging } = await import("./dialogue");
    const { ShotSchema } = await import("./schema");
    const mk = (id: string, order: number, extra = {}) => ShotSchema.parse({ id, order, durationS: 2, technique: "still-motion", imagePrompt: "A bottle.", ...extra });
    const p = { shots: [mk("a", 1), mk("b", 2), mk("c", 3, { startImage: { kind: "scene", id: "x" } })] } as never;
    const r = varyBrollStaging(p);
    expect(r.changed).toEqual(["a", "b"]);
    const out = (r.project as { shots: { imagePrompt: string }[] }).shots;
    expect(out[0]!.imagePrompt).toMatch(/Staging: top-down/);
    expect(out[1]!.imagePrompt).toMatch(/Staging: low angle/);
    expect(out[2]!.imagePrompt).toBe("A bottle.");
  });

  it("framing and staging leave prompts that already name their composition alone", async () => {
    const { varyBrollStaging, varyTalkingFraming, hasComposition } = await import("./dialogue");
    const { ShotSchema } = await import("./schema");
    expect(hasComposition("Eye-level close view along one white pharmacy shelf")).toBe(true);
    expect(hasComposition("Medium close-up, front, straight on")).toBe(true);
    expect(hasComposition("A bottle on oak.")).toBe(false);
    const b = (id: string, order: number, imagePrompt: string) => ShotSchema.parse({ id, order, durationS: 2, technique: "still-motion", imagePrompt });
    const r = varyBrollStaging({ shots: [b("a", 1, "Two bottles side by side. Eye-level front view."), b("b", 2, "A bottle.")] } as never);
    expect(r.changed).toEqual(["b"]);
    const t = (id: string, order: number, imagePrompt: string) => ShotSchema.parse({ id, order, durationS: 3, technique: "talking", imagePrompt });
    const f = varyTalkingFraming({ shots: [t("a", 1, "Hannah."), t("b", 2, "Hannah at a desk. Medium close-up, three-quarter view."), t("c", 3, "Hannah.")] } as never);
    expect(f.changed.map((x) => x.split(":")[0])).toEqual(["c"]);
  });

  it("re-cutting keeps every cutaway shot in the pool", async () => {
    const { voiceFirstCuts } = await import("./dialogue");
    const { ShotSchema } = await import("./schema");
    const sh = (id: string, order: number, technique: string, d = 2) => ShotSchema.parse({ id, order, durationS: d, technique, audio: technique === "talking" ? { kind: "voiceTake", id: "v", file: "a.wav" } : null });
    const p0 = { format: { maxCutS: 3 }, shots: [sh("t1", 1, "talking", 15), sh("b1", 2, "still-motion"), sh("b2", 3, "graphic"), sh("t2", 4, "talking", 15), sh("b3", 5, "still-motion"), sh("end", 6, "graphic")], edit: { cuts: [], audio: [] } } as never;
    const once = voiceFirstCuts(p0);
    const twice = voiceFirstCuts(once);
    const seq = (x: unknown) => (x as { edit: { cuts: { shotId: string }[] } }).edit.cuts.map((c) => c.shotId);
    expect(seq(twice)).toEqual(seq(once));
    expect(seq(once).filter((x) => x.startsWith("b"))).toEqual(["b1", "b2", "b3", "b1"]);
  });
  it("leaves out the silence at each take's head and tail when word times are known", async () => {
    const { voiceFirstCuts, EDGE_LEAD_S, EDGE_TAIL_S } = await import("./dialogue");
    const { ShotSchema } = await import("./schema");
    const sh = (id: string, order: number, technique: string, d = 2) => ShotSchema.parse({ id, order, durationS: d, technique, audio: technique === "talking" ? { kind: "voiceTake", id: "v", file: "a.wav" } : null });
    const p0 = { format: { maxCutS: 3 }, shots: [sh("t1", 1, "talking", 6), sh("b1", 2, "still-motion"), sh("t2", 3, "talking", 6)], edit: { cuts: [], audio: [] } } as never;
    const cuts = (x: unknown) => (x as { edit: { cuts: { shotId: string; inS: number; durationS: number }[] } }).edit.cuts;
    const full = cuts(voiceFirstCuts(p0));
    const trimmed = cuts(voiceFirstCuts(p0, {}, { t1: [0.5, 5.0], t2: [0.6, 5.2] }));
    const total = (c: { durationS: number }[]) => c.reduce((a, x) => a + x.durationS, 0);
    expect(total(full)).toBeCloseTo(12, 2);
    expect(total(trimmed)).toBeCloseTo(5.0 + EDGE_TAIL_S - (0.5 - EDGE_LEAD_S) + 5.2 + EDGE_TAIL_S - (0.6 - EDGE_LEAD_S), 2);
    expect(trimmed[0]).toMatchObject({ shotId: "t1", inS: 0.38 });
    expect(trimmed.find((c) => c.shotId === "t2")!.inS).toBeCloseTo(0.48, 2);
  });
});
