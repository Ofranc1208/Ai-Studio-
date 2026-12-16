import { describe, expect, it } from "vitest";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { writeStory, readStory, listStories, deleteStory, patchStory } from "./store";

describe("story library store", () => {
  useTempLibrary();
  it("writes and lists a story", async () => {
    const at = new Date().toISOString();
    await writeStory({
      schema: "studio.story.v1",
      id: "test-story-alpha",
      brandId: "zynava",
      label: "Test label",
      source: "A short test story.",
      storyOrigin: "owner",
      ownerDirection: "",
      topics: ["One", "Two", "Three"],
      exploreSource: "model",
      evaluation: null,
      pick: null,
      solRecommendedId: null,
      decisionId: null,
      projectId: null,
      stage: "story",
      titleViewIndex: 0,
      ledgerRefs: {},
      archived: false,
      createdAt: at,
      updatedAt: at,
    });
    const read = await readStory("test-story-alpha");
    expect(read.label).toBe("Test label");
    const rows = await listStories();
    expect(rows.some((r) => r.id === "test-story-alpha")).toBe(true);
    await deleteStory("test-story-alpha");
    await expect(readStory("test-story-alpha")).rejects.toThrow();
  });

  it("patches only the fields that were sent", async () => {
    const at = new Date().toISOString();
    await writeStory({
      schema: "studio.story.v1",
      id: "test-story-patch",
      brandId: "zynava",
      label: "Keep me",
      source: "Albert Szent-Györgyi had isolated a substance from adrenal glands.",
      storyOrigin: "model",
      ownerDirection: "",
      topics: ["One", "Two", "Three"],
      exploreSource: "model",
      evaluation: null,
      pick: null,
      solRecommendedId: "01",
      decisionId: null,
      projectId: null,
      stage: "story",
      titleViewIndex: 0,
      ledgerRefs: { evaluateAt: "2026-12-11T12:45:21.109Z" },
      archived: false,
      createdAt: at,
      updatedAt: at,
    });
    const raw = { label: "Renamed" };
    const parsed = (await import("./schema")).StoryPatchSchema.parse(raw);
    expect(parsed.ledgerRefs).toEqual({});
    expect(parsed.evaluation).toBeNull();
    await patchStory("test-story-patch", raw);
    const read = await readStory("test-story-patch");
    expect(read.label).toBe("Renamed");
    expect(read.solRecommendedId).toBe("01");
    expect(read.storyOrigin).toBe("model");
    expect(read.topics).toEqual(["One", "Two", "Three"]);
    expect(read.ledgerRefs.evaluateAt).toBe("2026-12-11T12:45:21.109Z");
    expect(read.pick).toBeNull();
  });
});