import { describe, expect, it } from "vitest";
import * as stillCheck from "./still-check";
import { objectAsk, parseVerdict, stillFlags, stillResult, strayText, type StillBrief } from "./still-check";

const brief = (o: Partial<StillBrief> = {}): StillBrief => ({ description: "Two plain bottles on oak. Warm light.", mustKeep: [], mustNotAppear: [], props: [], cast: null, ...o });

describe("still check: judged against its own shot", () => {
  it("asks about the shot's description, MUST lists, named props and cast; no topic, product or brand wording", () => {
    const a = objectAsk(brief({ mustKeep: ["eyes closed"], mustNotAppear: ["glasses", "clocks with numbers"], props: ["Multivitamin pill (white oblong tablet)"], cast: "cast-hannah" }));
    expect(a).toContain("Two plain bottles on oak. Warm light.");
    expect(a).toContain("mustNotAppear: any of these is visible: glasses; clocks with numbers");
    expect(a).toContain("mustKeepMissing: any of these is missing or changed: eyes closed");
    expect(a).toContain("propWrong:");
    expect(a).toContain("castRepeated:");
    expect(a).not.toMatch(/supplement|MAGNESIUM|topic|steam|wine/i);
    // a shot without cast has no cast flag and treats any unrequested person as extra
    expect(Object.keys(stillFlags(brief()))).toEqual(["wrongObject", "extraPeople", "printedText"]);
  });

  it("only words the description quotes are allowed text", () => {
    expect(strayText(["SALE", "Morning", "GLYC1NATE"], 'A shop sign reading "SALE" above the door.')).toEqual(["Morning", "GLYC1NATE"]);
    expect(strayText(["MAGNESIUM"], "A bottle on a shelf.")).toEqual(["MAGNESIUM"]);
  });

  it("parses the flags the shot asked about; junk is an error, never a pass", () => {
    const flags = Object.keys(stillFlags(brief({ mustNotAppear: ["steam"] })));
    expect(parseVerdict('ok: {"seen": "white pill bottles", "wrongObject": false, "mustNotAppear": false, "extraPeople": false, "printedText": false}', flags)).toEqual({ ok: true, seen: "white pill bottles", problems: [] });
    const bad = parseVerdict('{"seen": "wine", "wrongObject": true, "mustNotAppear": true, "note": "wine bottles, steam"}', flags);
    expect(bad.ok).toBe(false);
    expect(bad.problems[0]).toBe("wrongObject, mustNotAppear: wine bottles, steam");
    expect(parseVerdict("no idea", flags)).toMatchObject({ ok: false, error: true });
  });

  it("a check that could not run is recorded as not checked, never as a pass (the old catch recorded ok: true)", () => {
    expect(stillResult([], { ok: false, seen: "", problems: ["OpenAI 500"], error: true }, "t")).toEqual({ ok: false, error: true, why: "not checked: OpenAI 500", at: "t" });
    expect(stillResult([], { ok: true, seen: "x", problems: [] }, "t")).toEqual({ ok: true, error: false, why: "", at: "t" });
    expect(stillResult(["GLYC1NATE"], null, "t")).toMatchObject({ ok: false, error: false, why: "painted text: GLYC1NATE" });
  });

  it("D4: no automatic remake loop or remake cap is left", () => {
    for (const gone of ["remakeAllowed", "MAX_STILL_REMAKES", "STILL_FLAGS"]) expect(stillCheck).not.toHaveProperty(gone);
  });
});
