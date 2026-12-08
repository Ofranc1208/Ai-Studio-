import { describe, expect, it } from "vitest";
import { voiceStarts } from "@/lib/projects/captions";
import { ProjectSchema, type Project } from "@/lib/projects/schema";
import { effectiveCuts, voicePlacements } from "@/lib/projects/shots";
import { buildFfmpegArgs } from "./ffmpeg";
import type { Edl } from "./edl";

const take = (f: string) => ({ kind: "voiceTake" as const, id: "v", file: f });
const project = (o: Record<string, unknown>): Project => ProjectSchema.parse({ schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, createdAt: "t", updatedAt: "t", ...o });

describe("one editorial timeline: voice placement, captions, clip length and clip audio", () => {
  it("without a cut list every shot's voice starts at its shot (voice-over on B-roll included); scene masters are not played", () => {
    const p = project({ shots: [
      { id: "m", order: 1, durationS: 3, technique: "still-motion", role: "scene-master" },
      { id: "vo", order: 2, durationS: 2.5, technique: "broll-i2v", clipS: 4, audio: take("a") },
      { id: "t", order: 3, durationS: 3, technique: "talking", audio: take("b") },
    ] });
    expect(effectiveCuts(p).map((c) => [c.shotId, c.durationS])).toEqual([["vo", 2.5], ["t", 3]]);
    expect(voicePlacements(p).map((v) => [v.shotId, v.startS, v.inS])).toEqual([["vo", 0, 0], ["t", 2.5, 0]]);
    // captions read the same placements: before this, a project without explicit cuts got none
    expect([...voiceStarts(p)]).toEqual([["vo", 0], ["t", 2.5]]);
  });

  it("a first cut that starts inside the take keeps lip sync: the take starts earlier, or is trimmed at second 0", () => {
    const p = project({
      shots: [{ id: "b", order: 1, durationS: 1, technique: "still-motion" }, { id: "t", order: 2, durationS: 5, technique: "talking", audio: take("a") }, { id: "u", order: 3, durationS: 5, technique: "talking", audio: take("c") }],
      edit: { cuts: [{ shotId: "u", inS: 1.5, durationS: 1 }, { shotId: "b", inS: 0, durationS: 1 }, { shotId: "t", inS: 0.5, durationS: 2 }, { shotId: "u", inS: 3, durationS: 1 }] },
    });
    expect(voicePlacements(p).map((v) => [v.shotId, v.startS, v.inS])).toEqual([["t", 1.5, 0], ["u", 0, 1.5]]);
    expect([...voiceStarts(p)]).toEqual([["t", 1.5], ["u", -1.5]]);
  });

  it("starts sit on the frame grid the render cuts on", () => {
    const p = project({ shots: [{ id: "a", order: 1, durationS: 1.01, technique: "still-motion" }, { id: "t", order: 2, durationS: 3, technique: "talking", audio: take("a") }] });
    expect(voicePlacements(p)[0]!.startS).toBeCloseTo(30 / 30, 10);
  });

  it("explicit placements win and are matched back to their shot by the take they play", () => {
    const p = project({
      shots: [{ id: "t", order: 1, durationS: 3, technique: "talking", audio: take("a") }],
      edit: { audio: [{ ref: take("a"), startS: 0.4, inS: 0, gainDb: 0 }, { ref: { kind: "file", id: null, file: "music/bed.wav" }, startS: 0, inS: 0, gainDb: -18, durationS: 3 }] },
    });
    expect(voicePlacements(p).map((v) => [v.shotId, v.startS, v.gainDb])).toEqual([["t", 0.4, 0], [null, 0, -18]]);
    expect([...voiceStarts(p)]).toEqual([["t", 0.4]]);
  });

  it("an ambience bed keeps the shot's dialogue and does not play that recording twice", () => {
    const p = project({
      shots: [{ id: "t", order: 1, durationS: 3, technique: "talking", audio: take("a") }],
      edit: { audio: [{ ref: { kind: "file", id: null, file: "music/bed.wav" }, startS: 0, inS: 0, gainDb: -18, durationS: 3 }] },
    });
    const placed = voicePlacements(p);
    expect(placed.map((v) => v.ref.file)).toEqual(["a", "music/bed.wav"]);
    expect(placed.filter((v) => v.ref.file === "a")).toHaveLength(1);
  });

  it("the source clip may be longer than its cut: the edit plays durationS, not clipS", () => {
    const p = project({ shots: [{ id: "b", order: 1, durationS: 3, clipS: 5, technique: "broll-i2v" }] });
    expect(effectiveCuts(p)[0]!.durationS).toBe(3);
  });

  it("the render takes picture only from clips; sound comes only from placed audio (a clip's own audio is never mixed)", () => {
    const cut = (index: number, path: string) => ({ index, shotId: `s${index}`, technique: "talking", path, sha256: "h", isImage: false, inS: 0, startFrame: index * 90, frames: 90, zoom: [1, 1] as [number, number], focus: [0.5, 0.5] as [number, number], focusTo: null, text: "" });
    const edl: Edl = { fps: 30, width: 1080, height: 1920, totalFrames: 180, totalS: 6, cuts: [cut(0, "a.mp4"), cut(1, "b.mp4")], audio: [{ label: "v", path: "take.wav", sha256: "h", startS: 0, inS: 0, gainDb: 0 }], checks: [], pins: {} };
    const edit = project({}).edit;
    const args = buildFfmpegArgs(edl, edit, null, "out.mp4");
    const graph = args[args.indexOf("-filter_complex") + 1]!;
    expect(graph).toMatch(/\[0:v\]/);
    expect(graph).toMatch(/\[1:v\]/);
    expect(graph).not.toMatch(/\[[01]:a\]/);
    expect(graph).toMatch(/\[2:a\]atrim/);
    expect(args.filter((a, i) => args[i - 1] === "-map")).toEqual(["[vout]", "[aout]"]);
    // no placed audio: a silent bed, still never the clips' audio
    const silent = buildFfmpegArgs({ ...edl, audio: [] }, edit, null, "out.mp4");
    expect(silent).toContain("anullsrc=r=48000:cl=stereo");
    expect(silent[silent.indexOf("-filter_complex") + 1]).not.toMatch(/\[[01]:a\]/);
  });
});
