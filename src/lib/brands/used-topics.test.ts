import { describe, expect, it } from "vitest";
import { appendConfirmedTopic } from "@/lib/brands/topic-history";
import { createProject } from "@/lib/projects/store";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { usedTopicsForBrand } from "./used-topics";

const format = { durationS: 10, width: 1080, height: 1920, fps: 30, maxCutS: 3 };

describe("used topics", () => {
  useTempLibrary();

  it("merges confirmed history and this brand's project topics, newest history first", async () => {
    await appendConfirmedTopic("zynava", { topic: "Why labels on fish oil differ", title: "Fish", projectId: "fish" }, "2026-01-02T00:00:00.000Z");
    await createProject({
      id: "blend",
      displayName: "Blend",
      brandId: "zynava",
      format,
      brief: { topic: "price check on a blender" },
    });
    await createProject({
      id: "other",
      displayName: "Other",
      brandId: "the-last-guardian",
      format,
      brief: { topic: "a quiet night in a hotel room" },
    });
    const used = await usedTopicsForBrand("zynava");
    expect(used[0]).toBe("Why labels on fish oil differ");
    expect(used).toContain("price check on a blender");
    expect(used).not.toContain("a quiet night in a hotel room");
  });
});
