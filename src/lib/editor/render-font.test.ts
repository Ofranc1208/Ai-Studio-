import { describe, expect, it } from "vitest";
import { textFont } from "./render";

const p = (fontFile: string | null) => ({ id: "demo", edit: { fontFile } }) as Parameters<typeof textFont>[0];
const cuts = (text: string) => ({ cuts: [{ shotId: "s1", text }] }) as Parameters<typeof textFont>[1];

describe("D14: on-screen text never renders silently without a font", () => {
  it("fails the gate when a cut has text and no usable font", () => {
    const r = textFont(p(null), cuts("Find it at the store"), null);
    expect(r.fontPath).toBeNull();
    expect(r.checks).toEqual([expect.objectContaining({ ok: false, reason: expect.stringMatching(/no font is set.*s1 would render without their text/) })]);
    expect(textFont(p("C:/nowhere/missing.ttf"), cuts("x"), null).checks[0]).toMatchObject({ ok: false, reason: expect.stringMatching(/project font .* is missing/) });
  });
  it("passes with a font that exists, and adds no check when no cut has text", () => {
    expect(textFont(p(null), cuts("x"), __filename)).toEqual({ fontPath: __filename, checks: [{ label: "on-screen text font", ok: true }] });
    expect(textFont(p(null), cuts("  "), null).checks).toEqual([]);
  });
});
