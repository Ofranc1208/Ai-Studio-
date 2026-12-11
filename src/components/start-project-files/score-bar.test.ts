import { describe, expect, it } from "vitest";
import { scorePercent } from "./score-bar";

describe("score-bar", () => {
  it("maps 0–5 to 0–100%", () => {
    expect(scorePercent(0)).toBe(0);
    expect(scorePercent(5)).toBe(100);
    expect(scorePercent(3)).toBe(60);
    expect(scorePercent(4)).toBe(80);
  });

  it("clamps out of range values", () => {
    expect(scorePercent(-1)).toBe(0);
    expect(scorePercent(9)).toBe(100);
  });
});