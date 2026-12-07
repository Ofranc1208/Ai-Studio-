import { describe, expect, it } from "vitest";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { checkClipsForText } from "./text-check";
import { createProject, readProject } from "./store";

const take = (id: string) => ({ kind: "file" as const, file: `clips/${id}.mp4`, takeId: "take1", at: "2026-12-07T00:00:00Z" });

describe("clip text check", () => {
  useTempLibrary();
  it("D4/D16: reports painted text on the clip's take; never rejects, approves or remakes", async () => {
    await createProject({ id: "tc", displayName: "T", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, shots: [
      { id: "a", order: 1, durationS: 3, technique: "talking", takes: [take("a")], selectedTakeId: "take1" },
      { id: "b", order: 2, durationS: 3, technique: "talking", takes: [take("b")], selectedTakeId: "take1" },
      { id: "d", order: 4, durationS: 3, technique: "talking", takes: [take("d")], selectedTakeId: "take1" },
      { id: "c", order: 3, durationS: 3, technique: "still-motion" },
    ] });
    const r = await checkClipsForText("tc", async (f) => { if (f.endsWith("d.mp4")) throw new Error("OCR crashed"); return f.endsWith("b.mp4") ? ["SWIND JONSES"] : []; }, async () => new Map([["a", "/x/a.mp4"], ["b", "/x/b.mp4"], ["d", "/x/d.mp4"]]));
    expect(r.clean).toEqual(["a"]);
    expect(r.withText).toEqual([{ shotId: "b", text: ["SWIND JONSES"] }]);
    expect(r.notChecked).toEqual([{ shotId: "d", why: "OCR crashed" }]);
    const p = await readProject("tc");
    const shot = (id: string) => p.shots.find((s) => s.id === id)!;
    expect(shot("b").approval.status).toBe("pending_review");
    expect(shot("b").takes[0]!.textCheck).toMatchObject({ ok: false, error: false, why: "painted text: SWIND JONSES" });
    expect(shot("a").takes[0]!.textCheck).toMatchObject({ ok: true, error: false });
    // a check that could not run is never a pass
    expect(shot("d").takes[0]!.textCheck).toMatchObject({ ok: false, error: true, why: "not checked: OCR crashed" });
  });
});
