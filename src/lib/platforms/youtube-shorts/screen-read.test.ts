import { describe, expect, it, vi } from "vitest";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { BriefSchema, type MasterBrief } from "@/lib/projects/research-files/contract";
import { projectFile, readProject } from "@/lib/projects/store";
import { startProject } from "@/lib/projects/start";
import { generateShortsBrief, reviewShortsBrief } from ".";
import { reviewShortsStory } from "./head-of-story/story";
import { writeSpokenStory } from "./head-of-story/speak";
import type { ShortsCreative } from "./head-of-story/contract";
import type { VisualProposal } from "./visual-director/contract";
import { applyVisualPlan, writeVisualPlan } from "./visual-director/plan";
import { rebuildOutline } from "./visual-director/outline";
import { readShortsScreen } from "./screen";

vi.mock("@/lib/production/plan", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/production/plan")>();
  return {
    ...actual,
    planKeyframe: async () => {
      throw new Error("The picture plan stopped before a workflow.");
    },
  };
});

const STORY = "A chemist proposed a name. The story says the name was refused.";
const JAR = "A squat clear glass specimen jar with the lettering “Godnose?”";

function master(decisionId: string, topic: string): MasterBrief {
  return BriefSchema.parse({
    schema: "studio.masterBrief.v1",
    status: "approved",
    note: "",
    decisionId,
    topic,
    originalTopic: STORY,
    storyApproved: true,
    lunaTopics: [],
    solRecommendedId: null,
    selectedDiffersFromRecommendation: false,
    protocolSha256: "protocol",
    queries: ["q1", "q2"],
    sources: [{ id: "S1", url: "https://example.org/a", title: "A", publisher: "example.org", retrievedAt: "2026-12-16T00:00:00Z", publishedAt: null, excerpt: "text", sha256: "x", kind: "general", freshUntil: "2027-12-16T00:00:00Z" }],
    centralMessage: "A refused name can still carry the story.",
    audience: "Curious adults",
    whyTheyCare: "The refusal is the surprise.",
    discoveries: [{ text: "The name was turned down.", whyInteresting: "A no can be the story.", creativeUse: "Open on the refusal.", type: "from_source", sourceIds: ["S1"] }],
    questions: [],
    opportunities: [],
    comparisons: [],
    before: "The name came first.",
    after: "The later name came second.",
    engagement: [],
    claims: [
      { id: "C1", text: "The name was refused.", sourceId: "S1", quote: "refused", quoteMatched: true, support: "direct" },
    ],
    limits: ["The place is only in the story."],
    disclaimer: "Educational.",
    restrictions: "No medical claims.",
    topicReviewRequired: false,
    approval: { status: "approved", by: "Owner", at: "2026-12-16T00:00:00Z", notes: "" },
  });
}

function creative(headline: string): ShortsCreative {
  const titles = [headline, "A second way into the same refusal", "A third way into the same refusal"] as const;
  return {
    strategy: "The refusal is the interesting part.",
    opening: "Start from the name that did not stick.",
    progression: "The viewer meets the refusal, then why it matters.",
    payoff: "A rejected name can still explain the later name.",
    targetDurationSeconds: 40,
    exclude: [],
    claimPlan: [],
    headlineOptions: [...titles],
    recommendedHeadline: titles[0],
    headlineReason: "It keeps the refusal and the payoff together.",
  };
}

function picture(shotIds: string[]): VisualProposal["pictures"][number] {
  return {
    beatId: "b1",
    shotIds,
    intent: "The label fills the frame.",
    framing: "Close on the label, eye level, light from the left.",
    stillOrMotion: "still",
    continuity: "",
    person: "",
    place: "",
    wardrobe: "",
    object: JAR,
    personNeed: "none",
    placeNeed: "none",
    wardrobeNeed: "none",
    objectNeed: "create",
    needsCompanyReference: false,
  };
}

describe("story read when picture planning fails", () => {
  useTempLibrary();

  it("returns the story, the resource groups, and the planning error on the picture", async () => {
    const started = await startProject("How a refused name still explains the later one", "zynava", "Zynava", {
      displayName: "The name that did not stick",
      skipTitleLlm: true,
      decisionId: "decision-story-read",
      originalTopic: STORY,
      storyOrigin: "owner",
      ownerDirection: "Keep it plain.",
    });
    const id = started.project.id;
    const project = await readProject(id);
    await writeJsonAtomic(projectFile(id, "master-brief.v1.json"), master(project.topicDecision!.decisionId, project.displayName));
    const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(creative("The name that did not stick")) });
    await reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: saved.revision });
    await writeSpokenStory(id, { chat: async () => JSON.stringify({
      technique: "continuous",
      durationS: 12,
      lines: [{ id: "l1", narration: "The label used a nickname.", authorizationIds: [] }],
      beats: [{ id: "b1", purpose: "Open the refusal.", change: "", question: "", reveal: "", withhold: "", lineIds: ["l1"] }],
    }) });
    await reviewShortsStory(id, "approve", "Owner");
    await rebuildOutline(id);
    const outlined = await readProject(id);
    const proposal = { pictures: [picture(outlined.shots.map((shot) => shot.id))] };
    const visual = await writeVisualPlan(id, { chat: async () => JSON.stringify(proposal) });
    await applyVisualPlan(id, visual);
    const screen = await readShortsScreen(id);
    expect(screen.lines[0]?.narration).toBe("The label used a nickname.");
    expect(screen.shots.length).toBeGreaterThan(0);
    expect(screen.groups.map((group) => group.id)).toEqual(expect.arrayContaining(["props", "graphics"]));
    expect(screen.pictures.length).toBeGreaterThan(0);
    expect(screen.pictures[0]?.inspection?.limits.join(" ")).toMatch(/picture plan stopped before a workflow/);
    expect(screen.pictures[0]?.inspection?.recipe).toBeNull();
  });
});
