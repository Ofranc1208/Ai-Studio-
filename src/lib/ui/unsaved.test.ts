import { describe, expect, it } from "vitest";
import { confirmLeave, hasUnsaved, setUnsaved } from "./unsaved";

describe("unsaved-changes guard", () => {
  it("lets you leave when nothing is unsaved, asks otherwise", () => {
    expect(confirmLeave(() => { throw new Error("should not ask"); })).toBe(true);
    setUnsaved("story", true);
    expect(hasUnsaved()).toBe(true);
    expect(confirmLeave(() => false)).toBe(false);
    expect(hasUnsaved()).toBe(true);
    expect(confirmLeave(() => true)).toBe(true);
    expect(hasUnsaved()).toBe(false);
  });
});
