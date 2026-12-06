import { describe, expect, it } from "vitest";
import { TakeSchema } from "./schema";

const OLD_TAKE = { kind: "file", file: "takes/s01/t1.mp4", takeId: "t1", at: "2026-11-30T10:00:00Z" };

describe("take grade (optional, not approval)", () => {
  it("parses older take records with no grade unchanged", () => {
    const t = TakeSchema.parse(OLD_TAKE);
    expect(t.grade).toBeUndefined();
    expect(t.takeId).toBe("t1");
  });

  it("parses a grade with marks, defects and the next correction", () => {
    const t = TakeSchema.parse({
      ...OLD_TAKE,
      grade: { by: "agent:claude-code", at: "2026-12-06T15:00:00Z", marks: { shots: "hit", lines: "half", sync: "hit", same: "hit" }, defects: ["glasses on in bed"], next: "add 'no glasses in bed'" },
    });
    expect(t.grade?.marks).toEqual({ shots: "hit", lines: "half", sync: "hit", same: "hit" });
    expect(t.grade?.note).toBe("");
  });

  it("accepts partial marks and rejects unknown mark values", () => {
    expect(TakeSchema.parse({ ...OLD_TAKE, grade: { by: "owner", at: "t", marks: { same: "miss" } } }).grade?.defects).toEqual([]);
    expect(() => TakeSchema.parse({ ...OLD_TAKE, grade: { by: "owner", at: "t", marks: { sync: "great" } } })).toThrow();
  });
});
