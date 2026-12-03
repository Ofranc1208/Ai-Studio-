import { describe, expect, it } from "vitest";
import { stepsFrom, type ShotStatus } from "./progress";

const shot = (id: string, over: Partial<ShotStatus> = {}): ShotStatus => ({
  id, order: 1, technique: "still-motion", durationS: 2, beat: "", thumb: null, image: "approved", audio: "n/a", clip: "n/a",
  ready: true, stale: false, edited: false, versions: 1, canGenerateImage: true, blockers: [], ...over,
});
const plan = (over: Record<string, unknown> = {}) => ({
  script: { lines: [{ id: "L1", speaker: null, narration: "Hello", voiceDirection: "" }], approval: { status: "pending_review" as const, by: null, at: null } },
  cast: [],
  shots: [],
  renders: [],
  ...over,
}) as unknown as Parameters<typeof stepsFrom>[0];

describe("project steps", () => {
  it("empty project: story todo, everything else todo with a reason", () => {
    const s = stepsFrom(plan({ script: { lines: [], approval: { status: "pending_review", by: null, at: null } } }), []);
    expect(s.map((x) => x.id)).toEqual(["brand", "cast", "scenes", "story", "storyboard", "production", "render"]);
    expect(s.map((x) => x.state)).toEqual(["todo", "todo", "todo", "todo", "todo", "todo", "todo"]);
    expect(s[0]!.blockers).toContain("Pick a brand");
    expect(s[1]!.blockers).toContain("Pick at least one actor");
    expect(s[2]!.blockers).toContain("Pick 1 to 3 locations");
    expect(s[3]!.blockers).toContain("Write or paste the script lines");
  });

  it("counts images, approvals and clips, and says what blocks each step", () => {
    const shots = [
      shot("a", { image: "missing", ready: false }),
      shot("b", { image: "draft", ready: false }),
      shot("c", { technique: "talking", audio: "draft", clip: "experimental", ready: false }),
      shot("d", { technique: "talking", audio: "approved", clip: "missing", ready: false }),
      shot("e"),
    ];
    const s = stepsFrom(plan(), shots);
    const by = Object.fromEntries(s.map((x) => [x.id, x]));
    expect(by.story!.state).toBe("done");
    expect(by.cast!.state).toBe("todo");
    expect(by.storyboard!.summary).toBe("3/5 approved · 1 need an image");
    expect(by.storyboard!.blockers).toEqual(["1 shot without an image"]);
    expect(by.production!.state).toBe("progress");
    expect(by.production!.blockers).toEqual(["1 voice take not approved or missing", "1 clip not generated", "1 experimental clip (preview renders only)"]);
    expect(by.render!.state).toBe("todo");
    expect(by.render!.blockers[0]).toMatch(/4 shots not ready/);
  });

  it("a preview render is progress; only a validated final render completes the project", () => {
    const shots = [shot("a")];
    const r = (preview: boolean, ok: boolean) => ({ version: 1, file: "f", sha256: "x", at: "t", preview, edlFile: "e", validation: { ok, checks: [], probe: null, loudness: null } });
    expect(stepsFrom(plan({ renders: [r(true, true)] }), shots)[6]!.state).toBe("progress");
    expect(stepsFrom(plan({ renders: [r(false, true)] }), shots)[6]!.state).toBe("done");
    expect(stepsFrom(plan({ renders: [r(false, false)] }), shots)[6]!.state).toBe("progress");
  });
});
