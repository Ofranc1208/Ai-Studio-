import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { POST as explorePost } from "@/app/api/projects/explore/route";
import { brandTopicEditorialPath } from "@/lib/brands/topic-editorial";
import { approvedPath } from "@/lib/brands/business-knowledge/paths";
import { planContext } from "@/lib/intelligence/orchestrator";
import { ProjectSchema, ShotSchema } from "@/lib/projects/schema";
import { compileFor } from "@/lib/testing/compile-fixture";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { manualDirectorPrompt } from "./director-prompt";
import { startProject } from "./start";
import { readProject, writeProject } from "./store";
import { productionNarrative, storyFacts } from "./write-story";

const STORY = "A clerk finds that the serving line on a supplement label quietly doubles the amount a shopper thinks they are comparing, and the discovery is the directions, not the brand.";
const DIRECTION = "Create an interesting and entertaining educational topic for Zynava.";
const TITLE = "The serving line that quietly doubles a supplement's real price";

describe("creative continuity", () => {
  useTempLibrary();

  it("keeps owner direction out of the approved story and carries the story and discoveries", async () => {
    const started = await startProject(TITLE, "zynava", "Zynava", {
      displayName: TITLE.slice(0, 80),
      skipTitleLlm: true,
      decisionId: "decision-serving-line",
      originalTopic: STORY,
      storyOrigin: "owner",
      ownerDirection: DIRECTION,
    });
    expect(started.project.id.endsWith("-")).toBe(false);
    expect(started.project.topicDecision?.ownerDirection).toBe(DIRECTION);
    expect(started.project.topicDecision?.originalTopic).toBe(STORY);
    const brief = {
      schema: "studio.masterBrief.v1",
      status: "approved",
      centralMessage: "The serving line is the comparison, not the front number.",
      discoveries: [{ text: "The directions set the serving, and that number can double the front claim.", whyInteresting: "It changes the comparison.", creativeUse: "Show the line.", type: "inference", sourceIds: [] }],
      limits: ["No disease claim."],
      // The rest of a stored brief. Production reads only a brief that matches the brief schema.
      note: "", decisionId: "decision-serving-line", topic: TITLE, originalTopic: STORY, lunaTopics: [], solRecommendedId: null,
      selectedDiffersFromRecommendation: false, protocolSha256: "", queries: ["", ""], sources: [], audience: "", whyTheyCare: "",
      questions: [], opportunities: [], comparisons: [], before: "", after: "", engagement: [], claims: [], disclaimer: "",
      restrictions: "", topicReviewRequired: false, approval: { status: "approved", by: "Owner", at: "2026-12-16T00:00:00Z", notes: "" },
    };
    const { projectFile } = await import("./store");
    const { writeJsonAtomic } = await import("@/lib/storage/atomic");
    await writeJsonAtomic(projectFile(started.project.id, "master-brief.v1.json"), brief);
    const editorialPath = brandTopicEditorialPath("zynava");
    await mkdir(path.dirname(editorialPath), { recursive: true });
    await writeFile(editorialPath, "# Zynava\n\nEDITORIAL_MISSION_MARKER enjoyable discovery.", "utf8");
    const facts = await storyFacts(started.project.id);
    const approvedAt = facts.indexOf("APPROVED STORY");
    const directionAt = facts.indexOf("OWNER DIRECTION");
    expect(approvedAt).toBeGreaterThanOrEqual(0);
    expect(facts.slice(approvedAt, directionAt)).toContain(STORY);
    expect(facts.slice(approvedAt, directionAt)).not.toContain(DIRECTION);
    expect(facts).toContain("DISCOVERIES:");
    expect(facts).toContain("The directions set the serving");
    expect(facts).toContain("EDITORIAL MISSION");
    expect(facts).toContain("APPROVED BRIEF");
    expect(facts).not.toContain("NOTES FROM THE OWNER");
    expect(productionNarrative(started.project).subject).toBe(STORY);
    const prompt = await manualDirectorPrompt({ projectId: started.project.id });
    expect(prompt.text).toContain(STORY);
    expect(prompt.text).toContain("The directions set the serving");
    const modeB = await planContext(await readProject(started.project.id));
    expect(modeB.brief.story).toBe(STORY);
    expect(modeB.brief.discoveries?.[0]).toContain("The directions set the serving");
    expect(modeB.brief.ownerDirection).toBe(DIRECTION);
  });

  it("does not label an unmarked story as approved", async () => {
    const started = await startProject("A title about bottles", "zynava", "Zynava", {
      displayName: "Bottles",
      skipTitleLlm: true,
      decisionId: "decision-unreviewed",
    });
    const project = await readProject(started.project.id);
    await writeProject({
      ...project,
      topicDecision: {
        decisionId: "decision-unreviewed",
        originalTopic: DIRECTION,
        ownerDirection: "",
        lunaTopics: [],
        solRecommendedId: null,
        selectedTopic: project.brief.topic,
        at: project.topicDecision?.at ?? new Date().toISOString(),
      },
    });
    const facts = await storyFacts(started.project.id);
    expect(facts).toContain("STORY ON FILE");
    expect(facts).toContain(DIRECTION);
    expect(facts).not.toContain("APPROVED STORY");
    expect(productionNarrative(await readProject(started.project.id)).subject).toBe("A title about bottles");
    const modeB = await planContext(await readProject(started.project.id));
    expect(modeB.brief.story).toBeUndefined();
    expect(modeB.brief.unreviewedStory).toBe(DIRECTION);
  });

  it("refuses titles when approved research is missing", async () => {
    const res = await explorePost(new Request("http://127.0.0.1/api/projects/explore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idea: STORY, brandId: "biznuvita" }),
    }));
    expect(res.status).toBe(400);
    const body = await res.json() as { error?: string };
    expect(body.error).toMatch(/Approve business intelligence/);
  });

  it("keeps one company's editorial out of another's title brief", async () => {
    const editorialPath = brandTopicEditorialPath("zynava");
    await mkdir(path.dirname(editorialPath), { recursive: true });
    await writeFile(editorialPath, "ZYNAVA_ONLY_MARKER", "utf8");
    const { loadTopicBrief } = await import("./start/discover-files/brief");
    const other = await loadTopicBrief("biznuvita", "Biznuvita is a business brand.");
    expect(other).not.toContain("ZYNAVA_ONLY_MARKER");
    expect(other.indexOf("Biznuvita is a business brand.")).toBeLessThan(other.indexOf("three titles"));
  });

  it("compiles a shot from the shot plan and leaves business research out of the prompt", () => {
    const shot = ShotSchema.parse({ id: "s1", order: 1, durationS: 2, technique: "still-motion", imagePrompt: "A hand turns a supplement bottle to the serving line." });
    const project = ProjectSchema.parse({
      schema: "studio.project.v1",
      id: "demo",
      displayName: "Demo",
      createdAt: "t",
      updatedAt: "t",
      objective: "SECTION_D_MARKER must not enter the shot prompt",
      format: { durationS: 8, width: 1080, height: 1920, fps: 30, maxCutS: 3 },
      shots: [shot],
    });
    const compiled = compileFor(project, shot, []);
    expect(compiled.image).toBe("A hand turns a supplement bottle to the serving line.");
    expect(compiled.image).not.toContain("SECTION_D_MARKER");
    expect(approvedPath("zynava")).toMatch(/business-research\.approved\.md$/);
  });
});
