import { describe, expect, it } from "vitest";
import { objectAsk, parseVerdict, strayText } from "./still-check";

describe("still check", () => {
  it("asks about the named object, the topic and the known tells", () => {
    const a = objectAsk({ imagePrompt: "Two plain bottles on oak. Warm light.", refs: { characterId: null } } as never, "Cheap magnesium");
    expect(a).toContain("Two plain bottles on oak.");
    expect(a).not.toContain("Warm light");
    expect(a).toContain("Cheap magnesium");
    expect(a).toMatch(/steam/);
    expect(a).toContain("reads exactly MAGNESIUM");
  });

  it("the product's own name label is allowed text; anything else is not", () => {
    expect(strayText(["MAGNESIUM", "Magnesium.", "MAGNESlUM GLYC1NATE", "Supplement Facts"], "Is cheap magnesium really better value?")).toEqual(["MAGNESlUM GLYC1NATE", "Supplement Facts"]);
    expect(strayText(["MAGNESIUM"], "air fryers")).toEqual(["MAGNESIUM"]);
  });

  it("parses the flags; any flag fails, junk fails", () => {
    expect(parseVerdict('ok: {"seen": "white pill bottles", "wrongObject": false, "steam": false, "extraPeople": false, "printedText": false}')).toEqual({ ok: true, seen: "white pill bottles", problems: [] });
    const bad = parseVerdict('{"seen": "wine", "wrongObject": true, "steam": true, "note": "wine bottles, steam"}');
    expect(bad.ok).toBe(false);
    expect(bad.problems[0]).toBe("wrongObject, steam: wine bottles, steam");
    expect(parseVerdict("no idea").ok).toBe(false);
  });
});
