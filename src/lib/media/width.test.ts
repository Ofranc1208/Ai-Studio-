import { describe, expect, it } from "vitest";
import { parseWidthParam, withWidth } from "./width";

describe("withWidth", () => {
  it("is null for a missing src", () => {
    expect(withWidth(null, 360)).toBeNull();
    expect(withWidth(undefined, 360)).toBeNull();
  });
  it("appends w= as the first or a later query param", () => {
    expect(withWidth("/api/actors/a/media/p.png", 360)).toBe("/api/actors/a/media/p.png?w=360");
    expect(withWidth("/api/actors/a/media/p.png?x=1", 360)).toBe("/api/actors/a/media/p.png?x=1&w=360");
  });
});

describe("parseWidthParam", () => {
  it("returns null when w is missing or not a number", () => {
    expect(parseWidthParam(new Request("http://x/media/a.png"))).toBeNull();
    expect(parseWidthParam(new Request("http://x/media/a.png?w=no"))).toBeNull();
  });
  it("clamps to 32–1280", () => {
    expect(parseWidthParam(new Request("http://x/media/a.png?w=360"))).toBe(360);
    expect(parseWidthParam(new Request("http://x/media/a.png?w=8"))).toBe(32);
    expect(parseWidthParam(new Request("http://x/media/a.png?w=9999"))).toBe(1280);
  });
});
