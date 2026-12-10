import { describe, expect, it } from "vitest";
import { appendConfirmedTopic, listConfirmedTopics, normalizeTopicText, topicLinesForExplore } from "@/lib/brands/topic-history";
import { useTempLibrary } from "@/lib/testing/library-fixture";

describe("brand topic history", () => {
  useTempLibrary();

  it("normalizes topic text for dedup keys", () => {
    expect(normalizeTopicText("  Sunny   Window?  ")).toBe("sunny window?");
  });

  it("appends confirmed topics and lists newest first", async () => {
    await appendConfirmedTopic("zynava", { topic: "Does sun through glass give vitamin D?", title: "Glass And Vitamin D", projectId: "glass-vit-d" }, "2026-01-02T00:00:00.000Z");
    await appendConfirmedTopic("zynava", { topic: "Why labels on fish oil differ", title: "Fish Oil Labels", projectId: "fish-labels" }, "2026-01-03T00:00:00.000Z");
    const rows = await listConfirmedTopics("zynava");
    expect(rows).toHaveLength(2);
    expect(rows[0]!.topic).toContain("fish oil");
    expect(rows[0]!.source).toBe("owner-confirmed");
  });

  it("keeps two productions that share a topic, and does not add a second row for the same project", async () => {
    await appendConfirmedTopic("zynava", { topic: "Topic A", title: "One", projectId: "p1" });
    await appendConfirmedTopic("zynava", { topic: "  topic   a ", title: "Two", projectId: "p2" });
    await appendConfirmedTopic("zynava", { topic: "Topic A again", title: "One more", projectId: "p1" });
    const rows = await listConfirmedTopics("zynava");
    expect(rows.map((r) => r.projectId).sort()).toEqual(["p1", "p2"]);
  });

  it("feeds explore lines without duplicate normalized topics", async () => {
    await appendConfirmedTopic("zynava", { topic: "First idea", title: "First", projectId: "p1" });
    await appendConfirmedTopic("zynava", { topic: "first  idea", title: "Dup", projectId: "p2" });
    await appendConfirmedTopic("zynava", { topic: "Second idea", title: "Second", projectId: "p3" });
    expect(await topicLinesForExplore("zynava")).toEqual(["Second idea", "first idea"]);
  });
});