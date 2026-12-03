import { describe, expect, it } from "vitest";
import { assColor, buildAss, groupWords, timeScriptWords, voiceStarts } from "./captions";
import { ProjectSchema } from "./schema";

describe("word-timed captions", () => {
  const heard = [
    { w: "Is", s: 0, e: 0.2 }, { w: "cheap", s: 0.2, e: 0.5 }, { w: "magnesium", s: 0.5, e: 1.1 }, { w: "really", s: 1.1, e: 1.4 }, { w: "better", s: 1.4, e: 1.7 }, { w: "value?", s: 1.7, e: 2.1 },
    { w: "Find", s: 2.6, e: 2.8 }, { w: "the", s: 2.8, e: 2.9 }, { w: "best", s: 2.9, e: 3.1 }, { w: "price", s: 3.1, e: 3.4 }, { w: "at", s: 3.4, e: 3.5 }, { w: "Zenava.", s: 3.5, e: 4 },
  ];
  it("spells from the script, times from the recognizer, 2-4 words per caption", () => {
    const w = timeScriptWords("Is cheap magnesium really better value? Find the best price at Zynava.", heard);
    expect(w.at(-1)).toEqual({ w: "Zynava.", s: 3.5, e: 4 });
    const g = groupWords(w);
    expect(g.every((x) => x.length >= 2 && x.length <= 4)).toBe(true);
    expect(g.map((x) => x.map((y) => y.w).join(" "))).toEqual(["Is cheap magnesium really", "better value?", "Find the best price", "at Zynava."]);
  });
  it("highlights the spoken word in the brand accent, lower-middle third, no overlaps", () => {
    const g = groupWords(timeScriptWords("Is cheap magnesium really better value? Find the best price at Zynava.", heard));
    const ass = buildAss(g, 1080, 1920, "0x65ad16");
    expect(assColor("0x65ad16")).toBe("&H16AD65&");
    expect(ass).toContain("PlayResY: 1920");
    expect(ass).toContain("{\\c&H16AD65&}magnesium{\\c&HFFFFFF&}");
    expect(ass).toMatch(/Style: Cap,Arial Black,84,.*,2,86,86,422,1/);
    const ev = ass.split("\n").filter((l) => l.startsWith("Dialogue"));
    expect(ev).toHaveLength(12);
    const t = (x: string) => { const [h, m, s] = x.split(":"); return Number(h) * 3600 + Number(m) * 60 + Number(s); };
    for (let i = 1; i < ev.length; i++) expect(t(ev[i]!.split(",")[1]!)).toBeGreaterThanOrEqual(t(ev[i - 1]!.split(",")[2]!) - 1e-6);
  });
  it("places each take where its talking shot first appears", () => {
    const take = (f: string) => ({ kind: "voiceTake" as const, id: "v", file: f });
    const p = ProjectSchema.parse({
      schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, createdAt: "t", updatedAt: "t",
      shots: [{ id: "t1", order: 1, durationS: 4, technique: "talking", audio: take("a") }, { id: "b", order: 2, durationS: 2, technique: "still-motion" }, { id: "t2", order: 3, durationS: 4, technique: "talking", audio: take("b") }],
      edit: { cuts: [{ shotId: "t1", inS: 0, durationS: 2 }, { shotId: "b", inS: 0, durationS: 2 }, { shotId: "t2", inS: 0, durationS: 4 }] },
    });
    expect([...voiceStarts(p)]).toEqual([["t1", 0], ["t2", 4]]);
  });
});
