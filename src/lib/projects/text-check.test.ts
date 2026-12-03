import { describe, expect, it } from "vitest";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { checkClipsForText } from "./text-check";
import { createProject, readProject } from "./store";

describe("clip text check", () => {
  useTempLibrary();
  it("rejects clips where OCR finds painted text and keeps clean ones", async () => {
    await createProject({ id: "tc", displayName: "T", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, shots: [
      { id: "a", order: 1, durationS: 3, technique: "talking" },
      { id: "b", order: 2, durationS: 3, technique: "talking" },
      { id: "c", order: 3, durationS: 3, technique: "still-motion" },
    ] });
    const r = await checkClipsForText("tc", async (f) => (f.endsWith("b.mp4") ? ["SWIND JONSES"] : []), async () => new Map([["a", "/x/a.mp4"], ["b", "/x/b.mp4"]]));
    expect(r.clean).toEqual(["a"]);
    expect(r.withText).toEqual([{ shotId: "b", text: ["SWIND JONSES"] }]);
    const p = await readProject("tc");
    expect(p.shots.find((s) => s.id === "b")!.approval.status).toBe("rejected");
    expect(p.shots.find((s) => s.id === "b")!.approval.notes).toMatch(/SWIND JONSES/);
  });
});
