import { describe, expect, it } from "vitest";
import { listConfirmedTopics } from "@/lib/brands/topic-history";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { manualDirectorPrompt } from "./director-prompt";
import { setProjectHeadline, startProject, suggestTitle } from "./start";
import { productionNarrative, storyFacts } from "./write-story";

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
      storyOrigin: "owner",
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

  it("keeps one project for one decision id, and a second project when the same words are a new decision", async () => {
    const topic = "How can serving size make capsule and powder labels harder to compare?";
    const opts = {
      displayName: "Capsule Powder",
      skipTitleLlm: true,
      originalTopic: "Capsules vs Powders: Does It Matter?",
      storyOrigin: "owner" as const,
      lunaTopics: ["one", "two", "three"],
      solRecommendedId: "02",
    };
    const first = await startProject(topic, "zynava", "Zynava", { ...opts, decisionId: "decision-aaaabbbb" });
    const retry = await startProject(topic, "zynava", "Zynava", { ...opts, decisionId: "decision-aaaabbbb" });
    const other = await startProject(topic, "zynava", "Zynava", { ...opts, displayName: "Capsule Powder Again", decisionId: "decision-ccccdddd" });
    expect(retry.project.id).toBe(first.project.id);
    expect(other.project.id).not.toBe(first.project.id);
    expect(first.project.topicDecision?.originalTopic).toBe("Capsules vs Powders: Does It Matter?");
    expect(first.project.topicDecision?.lunaTopics).toEqual(["one", "two", "three"]);
    expect(first.project.topicDecision?.solRecommendedId).toBe("02");
    expect(first.project.brief.youtubeHeadline).toBe("");
    const headlined = await setProjectHeadline(first.project.id, "The front of the label is not the comparison");
    expect(headlined.id).toBe(first.project.id);
    expect(headlined.brief.youtubeHeadline).toBe("The front of the label is not the comparison");
    const rows = (await listConfirmedTopics("zynava")).filter((h) => h.topic === topic);
    expect(rows).toHaveLength(2);
    expect(rows.find((h) => h.projectId === first.project.id)?.youtubeHeadline).toBe("The front of the label is not the comparison");
  });

  it("keeps paragraph breaks in the stored story concept", async () => {
    const story = "The shopper turns the bottle.\n\nThe serving line is the comparison.";
    const started = await startProject("Why the serving line changes the comparison.", "zynava", "Zynava", {
      displayName: "Serving Line",
      skipTitleLlm: true,
      decisionId: "decision-storypara",
      originalTopic: story,
      storyOrigin: "owner",
    });
    expect(started.project.topicDecision?.originalTopic).toBe(story);
    expect(started.project.brief.topic).toBe("Why the serving line changes the comparison.");
    expect(productionNarrative(started.project).subject).toBe(story);
    const facts = await storyFacts(started.project.id);
    expect(facts).toContain("APPROVED STORY");
    expect(facts).toContain("The serving line is the comparison.");
    expect(facts).toContain("TITLE (do not treat this as a new story)");
    const prompt = await manualDirectorPrompt({ projectId: started.project.id });
    expect(prompt.text).toContain("The serving line is the comparison.");
    expect(prompt.text).toContain("SUBJECT: The shopper turns the bottle.");
  });

  it("refuses a headline over the YouTube limit", async () => {
    await expect(startProject("A real topic here", "zynava", "Zynava", {
      displayName: "Name",
      skipTitleLlm: true,
      youtubeHeadline: "x".repeat(101),
    })).rejects.toThrow(/100/);
  });
});
