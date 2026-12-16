import { describe, expect, it } from "vitest";
import { PLATFORMS, FIRST_PLATFORM, IMPLEMENTED, platformLabel } from "./platforms/platform-list";
import { nextStage, STAGES, stageStates, tabKeyIndex } from "./stages";

const open = (s: ReturnType<typeof stageStates>) => Object.fromEntries(s.map((x) => [x.id, x.open]));

describe("Creative Studio stages", () => {
  it("has exactly Story → Master Brief → Content → Review", () => {
    expect(STAGES.map((s) => s.label)).toEqual(["Story", "Master Brief", "Content", "Review"]);
    expect(nextStage("story")).toBe("brief");
    expect(nextStage("brief")).toBe("content");
    expect(nextStage("content")).toBe("review");
    expect(nextStage("review")).toBeNull();
  });

  it("opens only Story before a story and title are confirmed", () => {
    const s = stageStates({ storyConfirmed: false, briefStatus: null });
    expect(open(s)).toEqual({ story: true, brief: false, content: false, review: false });
    expect(s.find((x) => x.id === "brief")!.needs).toMatch(/confirm/i);
  });

  it("keeps Content locked until the existing brief approval is recorded", () => {
    for (const status of [null, "pending_review", "incomplete", "rejected"]) {
      const s = stageStates({ storyConfirmed: true, briefStatus: status });
      expect(open(s)).toEqual({ story: true, brief: true, content: false, review: true });
      expect(s.find((x) => x.id === "content")!.needs).toMatch(/Approve the Master Content Brief/);
    }
    const ok = stageStates({ storyConfirmed: true, briefStatus: "approved" });
    expect(open(ok)).toEqual({ story: true, brief: true, content: true, review: true });
    expect(ok.find((x) => x.id === "brief")!.done).toBe(true);
  });

  it("never treats an approved status without a confirmed story as approval", () => {
    const s = stageStates({ storyConfirmed: false, briefStatus: "approved" });
    expect(open(s).content).toBe(false);
    expect(s.find((x) => x.id === "brief")!.done).toBe(false);
  });

  it("moves through tabs with arrow, Home, and End keys", () => {
    expect(tabKeyIndex("ArrowRight", 3, 4)).toBe(0);
    expect(tabKeyIndex("ArrowLeft", 0, 4)).toBe(3);
    expect(tabKeyIndex("Home", 2, 9)).toBe(0);
    expect(tabKeyIndex("End", 2, 9)).toBe(8);
    expect(tabKeyIndex("Enter", 2, 9)).toBeNull();
  });
});

describe("platform navigation config", () => {
  it("lists the nine platforms in the approved order", () => {
    expect(PLATFORMS.map((p) => p.label)).toEqual([
      "YouTube Shorts", "YouTube Long", "TikTok", "Instagram", "Facebook", "Reddit", "X", "Quora", "Medium",
    ]);
    expect(new Set(PLATFORMS.map((p) => p.slug)).size).toBe(9);
    expect(FIRST_PLATFORM).toBe("youtube-shorts");
    expect(platformLabel("x")).toBe("X");
  });

  it("implements generation for YouTube Shorts only", () => {
    expect([...IMPLEMENTED]).toEqual(["youtube-shorts"]);
  });
});
