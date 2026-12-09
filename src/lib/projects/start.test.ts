import { describe, expect, it } from "vitest";
import { listConfirmedTopics } from "@/lib/brands/topic-history";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { startProject, suggestTitle } from "./start";

describe("internal project names", () => {
  it("uses the model name when it works and the trimmed idea when it fails", async () => {
    expect(await suggestTitle("sunny windows and vitamin D", "Zynava", async () => '"Sunny Window Myth"')).toEqual({ title: "Sunny Window Myth", source: "luna" });
    const bad = await suggestTitle("sunny windows and vitamin D", "Zynava", async () => { throw new Error("down"); });
    expect(bad.source).toBe("fallback");
    expect(bad.title).toBe("Sunny windows and vitamin D");
  });
});

describe("startProject after headline approval", () => {
  useTempLibrary();

  it("stores the topic, the internal name, and the YouTube headline without a second title call", async () => {
    const chat = async () => { throw new Error("should not ask for a title"); };
    const { project, titleSource } = await startProject("Shoppers compare price per serving on two bottles.", "zynava", "Zynava", {
      displayName: "Price Per Serving",
      skipTitleLlm: true,
      originalTopic: "vitamins",
      youtubeHeadline: "The bottle count is not the price",
      idempotencyKey: "once",
      chat,
    });
    expect(titleSource).toBe("explore");
    expect(project.displayName).toBe("Price Per Serving");
    expect(project.brief.topic).toContain("price per serving");
    expect(project.brief.youtubeHeadline).toBe("The bottle count is not the price");
    const row = (await listConfirmedTopics("zynava")).find((h) => h.projectId === project.id);
    expect(row?.originalTopic).toBe("vitamins");
    expect(row?.youtubeHeadline).toBe("The bottle count is not the price");
  });

  it("returns the same project when approval is retried", async () => {
    const first = await startProject("A quiet night in a hotel room.", "zynava", "Zynava", {
      displayName: "Hotel Night",
      skipTitleLlm: true,
      youtubeHeadline: "The key was in the wrong car",
      idempotencyKey: "retry-me",
    });
    const second = await startProject("A quiet night in a hotel room.", "zynava", "Zynava", {
      displayName: "Hotel Night",
      skipTitleLlm: true,
      youtubeHeadline: "The key was in the wrong car",
      idempotencyKey: "retry-me",
    });
    expect(second.project.id).toBe(first.project.id);
    expect(await listConfirmedTopics("zynava")).toHaveLength(1);
  });

  it("refuses a headline over the YouTube limit", async () => {
    await expect(startProject("A real topic here", "zynava", "Zynava", {
      displayName: "Name",
      skipTitleLlm: true,
      youtubeHeadline: "x".repeat(101),
    })).rejects.toThrow(/100/);
  });
});
