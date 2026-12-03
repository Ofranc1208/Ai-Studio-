import { describe, expect, it } from "vitest";
import { ago, groupByBrand, isHiddenProject, looksLikeTest } from "./home";

describe("home picker helpers", () => {
  it("recognises sandbox / test / e2e projects but not real ones", () => {
    expect(looksLikeTest({ id: "writer-sandbox-2026-12-02", displayName: "Compare the Same Supplement" })).toBe(true);
    expect(looksLikeTest({ id: "test-e2e-2026-12-02", displayName: "TEST - end-to-end pipeline check" })).toBe(true);
    expect(looksLikeTest({ id: "sandbox-replace-image-check", displayName: "SANDBOX replace-image check" })).toBe(true);
    expect(looksLikeTest({ id: "vitamin-d-guessing-game-v2", displayName: "The Vitamin D Guessing Game" })).toBe(false);
    expect(looksLikeTest({ id: "contest-winners", displayName: "Contest winners" })).toBe(false);
  });
  it("archived true hides, false restores, absent follows the test heuristic", () => {
    const t = { id: "test-x", displayName: "x" };
    expect(isHiddenProject({ ...t })).toBe(true);
    expect(isHiddenProject({ ...t, archived: false })).toBe(false);
    expect(isHiddenProject({ id: "real", displayName: "Real", archived: true })).toBe(true);
    expect(isHiddenProject({ id: "real", displayName: "Real" })).toBe(false);
  });
  it("groups by brand in brand order, no-brand last, empty groups dropped", () => {
    const items = [{ id: 1, brandId: "b" }, { id: 2, brandId: "a" }, { id: 3, brandId: null }, { id: 4, brandId: "a" }, { id: 5, brandId: "zzz" }];
    const g = groupByBrand(items, ["a", "b", "c"]);
    expect(g.map((x) => [x.brandId, x.items.map((i) => i.id)])).toEqual([["a", [2, 4]], ["b", [1]], [null, [3, 5]]]);
  });
  it("says how long ago in plain words", () => {
    const now = Date.parse("2026-12-02T20:00:00Z");
    expect(ago("2026-12-02T19:59:40Z", now)).toBe("just now");
    expect(ago("2026-12-02T19:48:00Z", now)).toBe("12 min ago");
    expect(ago("2026-12-02T17:00:00Z", now)).toBe("3 h ago");
    expect(ago("2026-12-01T19:00:00Z", now)).toBe("yesterday");
    expect(ago("2026-11-20T19:00:00Z", now)).toBe("Nov 20");
  });
});

describe("default brand for new projects", () => {
  it("starts on Zynava even when another brand was used last", async () => {
    const { defaultBrandId } = await import("./home");
    expect(defaultBrandId(["zynava", "biznuvita"], "biznuvita", "biznuvita")).toBe("zynava");
    expect(defaultBrandId(["biznuvita", "x"], "x", null)).toBe("x");
  });
});
