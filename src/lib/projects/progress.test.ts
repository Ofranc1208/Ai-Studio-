import { describe, expect, it } from "vitest";
import { renderInputsHash } from "@/lib/production/contract";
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
    // H: lines and shots exist, but the script waits for the owner
    expect(by.story!.state).toBe("review");
    expect(by.story!.blockers).toEqual(["Approve the script"]);
    expect(by.cast!.state).toBe("todo");
    expect(by.storyboard!.summary).toBe("3/5 approved · 1 need an image");
    expect(by.storyboard!.blockers).toEqual(["1 shot without an image"]);
    expect(by.production!.state).toBe("progress");
    expect(by.production!.blockers).toEqual(["1 voice take not approved or missing", "1 clip not generated", "1 experimental clip (preview renders only)"]);
    expect(by.render!.state).toBe("todo");
    expect(by.render!.blockers[0]).toMatch(/4 shots not ready/);
  });

  it("a preview render is progress; only a validated final whose inputs still match completes the project", () => {
    const shots = [shot("a")];
    const r = (preview: boolean, ok: boolean, inputs?: string) => ({ version: 1, file: "f", sha256: "x", at: "t", preview, edlFile: "e", inputs, validation: { ok, checks: [], probe: null, loudness: null } });
    expect(stepsFrom(plan({ renders: [r(true, true)] }), shots)[6]!.state).toBe("progress");
    const staleFinal = stepsFrom(plan({ renders: [r(false, true)] }), shots)[6]!;
    expect(staleFinal.state).toBe("progress");
    expect(staleFinal.blockers).toContain("Approve the script (Story step)");
    const silent = plan({ script: { lines: [], approval: { status: "pending_review", by: null, at: null } } });
    const stamp = renderInputsHash({ format: null, brief: null, script: silent.script, cast: silent.cast, locations: [], storyScenes: [], continuity: {}, shots: silent.shots, edit: { cuts: [] } });
    expect(stepsFrom(plan({ ...silent, renders: [r(false, true, stamp)] }), shots)[6]!.state).toBe("done");
    expect(stepsFrom(plan({ ...silent, renders: [r(false, true)] }), shots)[6]!.state).toBe("ready");
    expect(stepsFrom(plan({ renders: [r(false, false)] }), shots)[6]!.state).toBe("progress");
    expect(stepsFrom(plan({ renders: [r(true, true)] }), shots)[6]!.summary).toBe("preview v1 only (not a final)");
  });

  it("an old final is not current after the selected take or captions change", () => {
    const take = { takeId: "t1", sha256: "aaa", file: "a.mp4" };
    const media = { id: "a", order: 1, durationS: 2, technique: "still-motion" as const, refs: { characterId: null }, selectedTakeId: "t1", takes: [take] };
    const silent = { script: { lines: [], approval: { status: "pending_review" as const, by: null, at: null } }, shots: [media] };
    const hashOf = (over: Record<string, unknown> = {}) => {
      const x = plan({ ...silent, ...over });
      return renderInputsHash({ format: null, brief: null, script: x.script, cast: x.cast, locations: [], storyScenes: [], continuity: {}, shots: x.shots, edit: (x as { edit?: { cuts: unknown } }).edit ?? { cuts: [] } });
    };
    const r = (inputs: string) => ({ version: 1, file: "f", sha256: "x", at: "t", preview: false, edlFile: "e", inputs, validation: { ok: true, checks: [], probe: null, loudness: null } });
    const stamp = hashOf();
    expect(stepsFrom(plan({ ...silent, renders: [r(stamp)] }), [shot("a")])[6]!.state).toBe("done");
    expect(stepsFrom(plan({ ...silent, shots: [{ ...media, selectedTakeId: "t2", takes: [take, { takeId: "t2", sha256: "bbb", file: "b.mp4" }] }], renders: [r(stamp)] }), [shot("a")])[6]!.state).toBe("ready");
    expect(stepsFrom(plan({ ...silent, edit: { cuts: [], captionsFile: "new.ass" }, renders: [r(stamp)] }), [shot("a")])[6]!.state).toBe("ready");
  });

  it("H: awaiting review, stale or blocked, and ready for final production are told apart", () => {
    const approvedScript = (over: Record<string, unknown> = {}) => plan({ script: { lines: [{ id: "L1", speaker: null, narration: "Hello", voiceDirection: "" }], approval: { status: "approved", by: "Owner", at: "t", pins: { "script.lines": "x" } } }, ...over });
    // every image made, none approved: awaiting review, not "in progress" and not done
    expect(stepsFrom(plan(), [shot("a", { image: "draft", ready: false }), shot("b", { image: "draft", ready: false })])[4]!.state).toBe("review");
    // a stale image blocks the storyboard
    const stale = stepsFrom(plan(), [shot("a", { image: "draft", ready: false, stale: true, blockers: ["image made from older inputs"] }), shot("b")])[4]!;
    expect(stale.state).toBe("blocked");
    expect(stale.blockers).toContain("1 image made from older inputs: regenerate");
    // a stale clip blocks production
    expect(stepsFrom(plan(), [shot("c", { technique: "broll-i2v", clip: "draft", ready: false, blockers: ["clip made from older inputs"] })])[5]!.state).toBe("blocked");
    // a clip made but not approved is awaiting review
    expect(stepsFrom(plan(), [shot("c", { technique: "broll-i2v", clip: "draft", ready: false })])[5]!.state).toBe("review");
    // no motion shots on a project that is not a Short: no clip is required
    const idle = stepsFrom(plan(), [shot("a")])[5]!;
    expect(idle.state).toBe("not-required");
    expect(idle.summary).toBe("No clip is required.");
    // a Short whose shots are still the outline's still-motion pictures has not prepared motion
    const shortsPlan = plan({ script: { lines: [{ id: "L1", speaker: null, narration: "Hello", voiceDirection: "" }], approval: { status: "pending_review", by: null, at: null }, source: "youtube-shorts" } });
    const shorts = stepsFrom(shortsPlan, [shot("a")])[5]!;
    expect(shorts.state).toBe("todo");
    expect(shorts.summary).toBe("Motion requirements are not prepared.");
    expect(stepsFrom(shortsPlan, [])[1]).toMatchObject({ state: "not-required", blockers: [] });
    const motioned = stepsFrom(shortsPlan, [shot("a", { technique: "broll-i2v", clip: "missing", ready: false, audio: "n/a" })])[5]!;
    expect(motioned.state).toBe("todo");
    expect(motioned.summary).toBe("0/1 clips ready");
    // a rejected script is blocked
    expect(stepsFrom(plan({ script: { lines: [{ id: "L1", speaker: null, narration: "Hello", voiceDirection: "" }], approval: { status: "rejected", by: "Owner", at: "t" } } }), [shot("a")])[3]!.state).toBe("blocked");
    // the pinned approval no longer matches these words: the script is awaiting review again, so render is not ready
    expect(stepsFrom(approvedScript(), [shot("a")])[6]!.state).toBe("todo");
  });
});
