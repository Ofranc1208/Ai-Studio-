import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import * as providers from "@/lib/cost/providers";
import * as director from "@/lib/director/llm";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { BriefSchema, type MasterBrief } from "@/lib/projects/research-files/contract";
import { claimAuthorizationId } from "@/lib/projects/research-files/identity";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { startProject } from "@/lib/projects/start";
import type { ShortsCreative } from "./contract";
import { creativeContractIssues, creativeProblems, shortsBriefResponseSchema } from "./contract";
import { shortsContext, spokenContext } from "./context";
import { generateShortsBrief, reviewShortsBrief } from "./brief";

const CASES = [
  { id: "discovery", technique: "discovery", story: "A chemist proposed a name. Later work showed what the substance was.", care: "The naming mistake is the way in." },
  { id: "business", technique: "decision-guide", story: "A shop owner is choosing how to explain a service in one minute.", care: "They have to pick a way to say it." },
  { id: "commercial", technique: "problem-reframe", story: "A product label looks simple. The useful difference is easy to miss.", care: "The buyer wants the difference without a lecture." },
  { id: "narrative", technique: "expectation-context", story: "Someone expected a grand reveal and found a smaller, human reason.", care: "The feeling is already in the story." },
] as const;

function creative(label: string, care: string): ShortsCreative {
  const titles = [`${label} title one`, `${label} title two`, `${label} title three`] as const;
  return {
    strategy: `The ${label} reading. ${care}`,
    opening: "Open on the specific question.",
    progression: "Question, change, payoff.",
    payoff: "The viewer can repeat the turn.",
    targetDurationSeconds: 35,
    exclude: [],
    claimPlan: [],
    headlineOptions: [...titles],
    recommendedHeadline: titles[0],
    headlineReason: "It is the most specific.",
  };
}

function master(decisionId: string, story: string): MasterBrief {
  return BriefSchema.parse({
    schema: "studio.masterBrief.v1",
    status: "approved",
    note: "",
    decisionId,
    topic: "Confirmed story title",
    originalTopic: story,
    storyApproved: true,
    lunaTopics: [],
    solRecommendedId: null,
    selectedDiffersFromRecommendation: false,
    protocolSha256: "protocol",
    queries: ["q1", "q2"],
    sources: [{ id: "S1", url: "https://example.org/source", title: "A", publisher: "example.org", retrievedAt: "2026-12-16T00:00:00Z", publishedAt: null, excerpt: "page text", sha256: "x", kind: "general", freshUntil: "2027-12-16T00:00:00Z" }],
    centralMessage: "One turn is enough.",
    audience: "Curious adults",
    whyTheyCare: "The turn is the reason to watch.",
    discoveries: [{ text: "The useful detail.", whyInteresting: "It changes the reading.", creativeUse: "Land it once.", type: "from_source", sourceIds: ["S1"] }],
    questions: ["What is still unsettled?"],
    opportunities: [],
    comparisons: [{ text: "Two later accounts disagree.", illustration: false }],
    before: "The expectation.",
    after: "The context.",
    engagement: ["A viewer could retell the turn."],
    claims: [
      { id: "C1", text: "The record names the substance.", attribution: "Later article", sourceId: "S1", quote: "substance", quoteMatched: true, support: "direct" },
    ],
    limits: ["Do not invent a quotation."],
    disclaimer: "Educational entertainment.",
    restrictions: "No medical claims.",
    topicReviewRequired: false,
    approval: { status: "approved", by: "Owner", at: "2026-12-16T00:00:00Z", notes: "" },
  });
}

describe("Content Brief intelligence", () => {
  useTempLibrary();

  it("gives each story its own technique and keeps research pages out of the prompt", async () => {
    expect(new Set(CASES.map((row) => row.technique)).size).toBe(4);
    for (const row of CASES) {
      const started = await startProject(row.story, "zynava", "Zynava", {
        displayName: row.id,
        skipTitleLlm: true,
        decisionId: `decision-${row.id}`,
        originalTopic: row.story,
        storyOrigin: "owner",
      });
      const project = await readProject(started.project.id);
      const brief = master(project.topicDecision!.decisionId, row.story);
      await writeJsonAtomic(projectFile(project.id, "master-brief.v1.json"), brief);
      const claim = brief.claims[0]!;
      await writeProject({
        ...project,
        brief: {
          ...project.brief,
          claims: [{
            id: claim.id,
            text: claim.text,
            source: claim.sourceId,
            quote: claim.quote,
            support: claim.support,
            attribution: claim.attribution,
            authorizationId: claimAuthorizationId(claim),
            verified: true,
            provenance: "owner",
            note: "",
          }],
        },
      });
      const pack = await shortsContext(project.id);
      expect(pack?.system).toContain("Head of Story methodology");
      expect(pack?.system).toContain("YouTube Shorts content brief");
      expect(pack?.system).toContain("meaningful, satisfying payoff");
      expect(pack?.system).toContain("same story and the same promised payoff");
      expect(pack?.system).toContain("most compelling truthful title");
      expect(pack?.system).not.toContain("YouTube Shorts spoken story");
      expect(pack?.system).not.toMatch(/Godnose|Zynava|vitamin C/i);
      const user = JSON.parse(pack!.user) as {
        confirmedTitle: string;
        story: { text: string };
        comparisons: string[];
        openQuestions: string[];
        engagement: string[];
        moments: Array<Record<string, unknown>>;
      };
      expect(user.story.text).toBe(row.story);
      expect(user.confirmedTitle).toBe("Confirmed story title");
      expect(user.comparisons).toEqual(["Two later accounts disagree."]);
      expect(user.openQuestions).toEqual(["What is still unsettled?"]);
      expect(user.engagement).toEqual(["A viewer could retell the turn."]);
      expect(user.moments[0]).not.toHaveProperty("sources");
      expect(pack!.user).not.toContain("https://example.org/source");
      expect(pack!.user).not.toContain("page text");
      const saved = await generateShortsBrief(project.id, { chat: async () => JSON.stringify(creative(row.technique, row.care)) });
      expect(saved.creative.strategy).toContain(row.technique);
      expect(saved.selectedHeadline).toBe(saved.creative.recommendedHeadline);
      expect(saved.creative.headlineOptions).toHaveLength(3);
      if (row.id === "narrative") {
        const approved = await reviewShortsBrief(project.id, { decision: "approve", by: "Owner", revision: saved.revision });
        expect(approved.status).toBe("approved");
        const after = await readProject(project.id);
        expect(after.brief.topic).toBe(row.story);
        expect(after.brief.youtubeHeadline).toBe("expectation-context title one");
        expect(after.script.lines).toHaveLength(0);
      }
    }
  });

  it("refuses a long plan and a refused claim stated as fact", () => {
    const handoff = {
      claims: [{ id: "C2", authorizationId: "a", text: "He was a chef.", attribution: "", support: "unsupported" as const, quote: "", sourceUrl: "", standing: "refused" as const }],
      centralMessage: "",
      audience: "",
      whyTheyCare: "",
      before: "",
      after: "",
      moments: [],
      opportunities: [],
      comparisons: [],
      engagement: [],
      openQuestions: [],
      limits: [],
      disclaimer: "",
    };
    const sample = creative("continuous", "The contrast is enough.");
    expect(creativeProblems({ ...sample, targetDurationSeconds: 90 }, handoff).join(" ")).toMatch(/50 seconds/);
    expect(creativeProblems({ ...sample, strategy: "He was a chef." }, handoff).join(" ")).toMatch(/refused/);
  });

  it("projects the live contract and keeps the old Godnose reply out of it", async () => {
    const schema = shortsBriefResponseSchema();
    const properties = schema.properties as Record<string, { type?: string; items?: { type?: string; properties?: Record<string, { type?: string }> } }>;
    expect(schema).toMatchObject({ type: "object", additionalProperties: false });
    expect(schema.required).toEqual(Object.keys(properties));
    expect(properties).not.toHaveProperty("visual");
    expect(properties).not.toHaveProperty("selectedHeadline");
    expect(properties).not.toHaveProperty("technique");
    expect(properties.targetDurationSeconds).toEqual({ type: "integer" });
    expect(properties.claimPlan).toEqual({
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { id: { type: "string", minLength: 1, maxLength: 40 }, use: { type: "string", minLength: 1, maxLength: 500 } },
        required: ["id", "use"],
      },
    });
    expect(properties.headlineOptions).toEqual({ type: "array", items: { type: "string", minLength: 2, maxLength: 100 } });
    expect(JSON.stringify(schema)).not.toMatch(/minItems|maxItems|minimum|maximum/);

    const saved = JSON.parse(readFileSync(path.join(process.cwd(), "src/lib/platforms/youtube-shorts/head-of-story/fixtures/godnose-2026-12-17-visual-string.json"), "utf8")) as { reply: string };
    expect(creativeContractIssues(saved.reply).length).toBeGreaterThan(0);
    const parsed = JSON.parse(saved.reply) as { visual?: string; headlineOptions: string[] };
    expect(parsed.visual).toContain("mystery substance");
    expect(parsed.headlineOptions).toHaveLength(3);

    const started = await startProject("A chemist proposed a name.", "zynava", "Zynava", {
      displayName: "structured",
      skipTitleLlm: true,
      decisionId: "decision-structured",
      originalTopic: "A chemist proposed a name.",
      storyOrigin: "owner",
    });
    const project = await readProject(started.project.id);
    await writeJsonAtomic(projectFile(project.id, "master-brief.v1.json"), master(project.topicDecision!.decisionId, "A chemist proposed a name."));
    const spy = vi.spyOn(providers, "openAiStructured").mockResolvedValue({
      json: creative("discovery", "The naming mistake is the way in."),
      usage: { inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, reasoningTokens: 0 },
    });
    vi.spyOn(director, "directorLlm").mockReturnValue({ provider: "openai", model: "gpt-6-luna" });
    const result = await generateShortsBrief(project.id);
    expect(spy).toHaveBeenCalledOnce();
    expect(spy.mock.calls[0]?.[0]).toMatchObject({
      task: "shortsBrief",
      model: "gpt-6.3-astra",
      name: "youtube_shorts_content_brief",
      effort: "medium",
      serviceTier: "default",
      schema,
    });
    expect(result.status).toBe("pending_review");
  });

  it("gives two projects the same spoken instructions and their own brief, title, story, direction, and facts", async () => {
    const rows = [
      { id: "alpha", story: "A ledger hid the first entry.", direction: "Keep the turn late.", title: "The First Entry Was Missing", care: "Open on the missing entry.", seconds: 35, fact: "The ledger names the first entry." },
      { id: "beta", story: "A clock was set to the wrong noon.", direction: "Say the correction plainly.", title: "Noon Was Not Where the Clock Said", care: "Open on the wrong noon.", seconds: 28, fact: "The clock was one hour ahead." },
    ];
    const packs = [];
    for (const row of rows) {
      const started = await startProject(row.story, "zynava", "Zynava", {
        displayName: row.id,
        skipTitleLlm: true,
        decisionId: `decision-${row.id}`,
        originalTopic: row.story,
        storyOrigin: "owner",
      });
      const project = await readProject(started.project.id);
      const source = master(project.topicDecision!.decisionId, row.story);
      source.claims[0] = { ...source.claims[0]!, text: row.fact };
      await writeJsonAtomic(projectFile(project.id, "master-brief.v1.json"), source);
      const claim = source.claims[0]!;
      await writeProject({
        ...project,
        topicDecision: { ...project.topicDecision!, ownerDirection: row.direction },
        brief: {
          ...project.brief,
          claims: [{
            id: claim.id,
            text: claim.text,
            source: claim.sourceId,
            quote: claim.quote,
            support: claim.support,
            attribution: claim.attribution,
            authorizationId: claimAuthorizationId(claim),
            verified: true,
            provenance: "owner",
            note: "",
          }],
        },
      });
      const draft = { ...creative("discovery", row.care), targetDurationSeconds: row.seconds, recommendedHeadline: row.title, headlineOptions: [row.title, `${row.title} two`, `${row.title} three`] as [string, string, string] };
      const saved = await generateShortsBrief(project.id, { chat: async () => JSON.stringify(draft) });
      await reviewShortsBrief(project.id, { decision: "approve", by: "Owner", revision: saved.revision });
      packs.push(await spokenContext(project.id));
    }
    const [first, second] = packs;
    expect(first?.system).toBe(second?.system);
    expect(first?.system).toContain("Head of Story methodology");
    expect(first?.system).toContain("YouTube Shorts spoken story");
    expect(first?.system).not.toContain("YouTube Shorts content brief");
    expect(first?.system).not.toMatch(/Godnose|Zynava/i);
    expect(first?.system).not.toContain(rows[0]!.story);
    expect(first?.system).not.toContain(rows[1]!.story);
    const left = JSON.parse(first!.user) as { story: { text: string }; ownerDirection: string; selectedHeadline: string; intendedDurationSeconds: number; contentBrief: { strategy: string }; claims: { allowed: Array<{ text: string }> } };
    const right = JSON.parse(second!.user) as typeof left;
    expect(left.story.text).toBe(rows[0]!.story);
    expect(right.story.text).toBe(rows[1]!.story);
    expect(left.ownerDirection).toBe(rows[0]!.direction);
    expect(right.ownerDirection).toBe(rows[1]!.direction);
    expect(left.selectedHeadline).toBe(rows[0]!.title);
    expect(right.selectedHeadline).toBe(rows[1]!.title);
    expect(left.contentBrief.strategy).toContain(rows[0]!.care);
    expect(right.contentBrief.strategy).toContain(rows[1]!.care);
    expect(left.intendedDurationSeconds).toBe(35);
    expect(right.intendedDurationSeconds).toBe(28);
    expect(left.claims.allowed.map((claim) => claim.text)).toEqual([rows[0]!.fact]);
    expect(right.claims.allowed.map((claim) => claim.text)).toEqual([rows[1]!.fact]);
    expect(left.contentBrief.strategy).not.toBe(right.contentBrief.strategy);
  });
});
