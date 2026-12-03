import { describe, expect, it } from "vitest";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { parsePolish, polishScript } from "./polish";
import { createProject, readProject } from "./store";

describe("script polish pass", () => {
  useTempLibrary();
  it("keeps line count and the brand CTA, rewrites fragments", async () => {
    expect(parsePolish('{"lines":["a","b"]}', 3)).toBeNull();
    await createProject({ id: "pp", displayName: "P", brandId: "zynava", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, script: { lines: [{ id: "L1", narration: "Check the checkout total," }, { id: "L2", narration: "Find the best price at Zynava." }] } });
    const r = await polishScript("pp", async () => '{"lines":["Always check the total at checkout.","Find the best price somewhere."]}');
    expect(r).toEqual({ changed: 1 });
    const p = await readProject("pp");
    expect(p.script.lines.map((l) => l.narration)).toEqual(["Always check the total at checkout.", "Find the best price at Zynava."]);
  });
});
