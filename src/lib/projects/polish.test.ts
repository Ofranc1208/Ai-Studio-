import { describe, expect, it } from "vitest";
import { decide } from "@/lib/quality/approval";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { keepsProtected, parsePolish, polishScript } from "./polish";
import { createProject, readProject, writeProject } from "./store";

describe("script polish pass", () => {
  useTempLibrary();
  it("keeps line count and the project's own brand name, rewrites fragments", async () => {
    expect(parsePolish('{"lines":["a","b"]}', 3)).toBeNull();
    await createProject({ id: "pp", displayName: "P", brandId: "zynava", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, script: { lines: [{ id: "L1", narration: "Check the checkout total," }, { id: "L2", narration: "Find the best price at Zynava." }] } });
    const r = await polishScript("pp", async () => '{"lines":["Always check the total at checkout.","Find the best price somewhere."]}');
    expect(r).toEqual({ changed: 1 });
    const p = await readProject("pp");
    expect(p.script.lines.map((l) => l.narration)).toEqual(["Always check the total at checkout.", "Find the best price at Zynava."]);
  });

  it("protects the brand and CTA the project names, not a hardcoded brand", () => {
    expect(keepsProtected("Try Acme today.", "Try it today.", ["Acme"])).toBe(false);
    expect(keepsProtected("Try Acme today.", "Give Acme a try today.", ["Acme"])).toBe(true);
    // another brand's name is not protected in this project
    expect(keepsProtected("Zynava is mentioned.", "It is mentioned.", ["Acme", ""])).toBe(true);
  });

  it("a polished script goes back to review: the approval of the old words does not carry over", async () => {
    await createProject({ id: "pa", displayName: "P", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, script: { lines: [{ id: "L1", narration: "Check the checkout total," }] } });
    const p = await readProject("pa");
    await writeProject({ ...p, script: { ...p.script, approval: decide({ decision: "approve", by: "Owner", pins: {}, at: "2026-12-07T00:00:00Z" }) } });
    await polishScript("pa", async () => '{"lines":["Always check the total at checkout."]}');
    expect((await readProject("pa")).script.approval.status).toBe("pending_review");
  });
});
