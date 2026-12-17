import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import * as providers from "@/lib/cost/providers";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { BriefSchema, type MasterBrief } from "@/lib/projects/research-files/contract";
import { claimAuthorizationId } from "@/lib/projects/research-files/identity";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { startProject } from "@/lib/projects/start";
import { creativeProblems, type ShortsCreative } from "./youtube-shorts-files/contract";
import { handoffFrom } from "@/lib/projects/research-files/handoff";
import {
  editShortsBrief,
  estimateShortsBrief,
  generateShortsBrief,
  readShortsWorkspace,
  reviewShortsBrief,
} from "./youtube-shorts";
import { readShortsBrief } from "./youtube-shorts-files/store";
import { reviewShortsStory, writeMockStory } from "./youtube-shorts-files/story";

const STORY = "A chemist proposed the name Godnose. The story says he worked in Paris.";

function master(decisionId: string, status: MasterBrief["status"]): MasterBrief {
  return BriefSchema.parse({
    schema: "studio.masterBrief.v1",
    status,
    note: "",
    decisionId,
    topic: "How did Godnose miss the name vitamin C?",
    originalTopic: STORY,
    storyApproved: true,
    lunaTopics: [],
    solRecommendedId: null,
    selectedDiffersFromRecommendation: false,
    protocolSha256: "protocol",
    queries: ["q1", "q2"],
    sources: [{ id: "S1", url: "https://example.org/a", title: "A", publisher: "example.org", retrievedAt: "2026-12-16T00:00:00Z", publishedAt: null, excerpt: "text", sha256: "x", kind: "general", freshUntil: "2027-12-16T00:00:00Z" }],
    centralMessage: "A rejected name still points at the discovery.",
    audience: "Curious adults",
    whyTheyCare: "The name is the surprise.",
    discoveries: [{ text: "The name was turned down.", whyInteresting: "A no can be the story.", creativeUse: "Open on the refusal.", type: "from_source", sourceIds: ["S1"] }],
    questions: [],
    opportunities: [],
    comparisons: [],
    before: "The name came first.",
    after: "The vitamin name came later.",
    engagement: [],
    claims: [
      { id: "C1", text: "The test ran for weeks.", attribution: "Later reference article", sourceId: "S1", quote: "weeks", quoteMatched: true, support: "direct" },
      { id: "C2", text: "He was a chef.", sourceId: "S1", quote: "", quoteMatched: false, support: "unsupported" },
      { id: "C3", text: "The name was refused.", sourceId: "S1", quote: "refused", quoteMatched: true, support: "partial" },
    ],
    limits: ["The Paris detail is only in the story."],
    disclaimer: "Educational.",
    restrictions: "No medical claims.",
    topicReviewRequired: false,
    approval: status === "approved" ? { status: "approved", by: "Owner", at: "2026-12-16T00:00:00Z", notes: "" } : null,
  });
}

function goodCreative(): ShortsCreative {
  return {
    angle: "The refusal is the interesting part.",
    audience: "Curious adults who like a naming story.",
    takeaway: "A rejected name can still explain the discovery.",
    opening: "Start from the name that did not stick.",
    progression: "The viewer meets the refused name, then why the refusal matters, then the later vitamin name.",
    develop: ["The name was turned down."],
    exclude: [],
    education: "A name and a molecule are not the same step.",
    visual: ["The refused name beside the later vitamin name."],
    duration: "About 40 seconds, because the contrast is one turn.",
    brand: "",
    qualifications: [],
    decisions: [],
  };
}

async function projectWith(status: MasterBrief["status"]) {
  const started = await startProject("How did Godnose miss the name vitamin C?", "zynava", "Zynava", {
    displayName: "Shorts brief",
    skipTitleLlm: true,
    decisionId: `decision-${status.replaceAll("_", "-")}`,
    originalTopic: STORY,
    storyOrigin: "owner",
    ownerDirection: "Keep it plain.",
  });
  const project = await readProject(started.project.id);
  const brief = master(project.topicDecision!.decisionId, status);
  await writeJsonAtomic(projectFile(project.id, "master-brief.v1.json"), brief);
  const allowed = brief.claims[0]!;
  const refused = brief.claims[1]!;
  await writeProject({
    ...project,
    brief: {
      ...project.brief,
      claims: [
        {
          id: allowed.id,
          text: allowed.text,
          source: allowed.sourceId,
          quote: allowed.quote,
          support: allowed.support,
          attribution: allowed.attribution,
          authorizationId: claimAuthorizationId(allowed),
          verified: true,
          provenance: "owner",
          note: "",
        },
        {
          id: refused.id,
          text: refused.text,
          source: refused.sourceId,
          quote: refused.quote,
          support: refused.support,
          authorizationId: claimAuthorizationId(refused),
          verified: false,
          provenance: "owner",
          note: "reject by Owner",
        },
      ],
    },
  });
  return { id: project.id, brief };
}

describe("YouTube Shorts content brief", () => {
  useTempLibrary();

  it("does not treat the story sentence as an allowed fact", async () => {
    const { brief } = await projectWith("approved");
    const handoff = handoffFrom(brief, [
      {
        id: "C1",
        text: "The test ran for weeks.",
        source: "S1",
        quote: "weeks",
        support: "direct",
        attribution: "Later reference article",
        authorizationId: claimAuthorizationId(brief.claims[0]!),
        verified: true,
        provenance: "owner",
        note: "",
      },
      {
        id: "C2",
        text: "He was a chef.",
        source: "S1",
        quote: "",
        support: "unsupported",
        authorizationId: claimAuthorizationId(brief.claims[1]!),
        verified: false,
        provenance: "owner",
        note: "",
      },
    ]);
    expect(handoff?.claims.find((claim) => claim.text.includes("Paris"))).toBeUndefined();
    expect(creativeProblems({ ...goodCreative(), angle: "He was a chef." }, handoff!).join(" ")).toMatch(/refused/);
    expect(creativeProblems({ ...goodCreative(), duration: "90 minutes" }, handoff!).join(" ")).toMatch(/three minutes/);
  });

  it("refuses generation while the Master Brief is still pending and does not call the model", async () => {
    const { id } = await projectWith("pending_review");
    const chat = vi.fn(async () => "{}");
    await expect(generateShortsBrief(id, { chat })).rejects.toThrow(/Approve the Master Content Brief/);
    expect(chat).not.toHaveBeenCalled();
    expect(await estimateShortsBrief(id)).toBeNull();
  });

  it("writes one brief from an approved Master Brief, keeps it across a reread, and preserves a failed second run", async () => {
    const search = vi.spyOn(providers, "tavilySearch").mockResolvedValue([]);
    const extract = vi.spyOn(providers, "tavilyExtract").mockResolvedValue([]);
    const { id } = await projectWith("approved");
    const estimate = await estimateShortsBrief(id);
    expect(estimate!.usd).toBeGreaterThan(0);
    expect(estimate!.usd).toBeLessThanOrEqual(0.1);
    expect(estimate!.ceilingUsd).toBe(0.1);
    const chat = vi.fn(async (system: string, user: string) => {
      expect(system).toContain("YouTube Shorts content brief");
      expect(system).not.toContain("WRITER PACK");
      expect(system).not.toContain("research director");
      expect(user).toContain("Not factual permission");
      expect(user).toContain("worked in Paris");
      expect(user).not.toContain("https://example.org/a");
      return JSON.stringify(goodCreative());
    });
    const saved = await generateShortsBrief(id, { chat, now: "2026-12-16T18:00:00Z" });
    expect(chat).toHaveBeenCalledTimes(1);
    expect(saved.status).toBe("pending_review");
    expect(saved.creative.angle).toContain("refusal");
    const again = await readShortsBrief(id);
    expect(again?.revision).toBe(saved.revision);
    await expect(generateShortsBrief(id, { chat: async () => { throw new Error("provider down"); } })).rejects.toThrow(/Nothing was saved/);
    expect((await readShortsBrief(id))?.revision).toBe(saved.revision);
    expect(search).not.toHaveBeenCalled();
    expect(extract).not.toHaveBeenCalled();
  });

  it("stops before the call when the reserve would pass $0.10 and refuses a second run while one is open", async () => {
    const { id } = await projectWith("approved");
    const chat = vi.fn(async () => JSON.stringify(goodCreative()));
    await expect(generateShortsBrief(id, { chat, reserveUsd: 0.2 })).rejects.toThrow(/\$0\.10/);
    expect(chat).not.toHaveBeenCalled();
    let release: (value: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => { release = resolve; });
    const first = generateShortsBrief(id, { chat: () => gate });
    await new Promise((resolve) => setTimeout(resolve, 40));
    await expect(generateShortsBrief(id, { chat })).rejects.toThrow(/already being generated/);
    release(JSON.stringify(goodCreative()));
    await first;
  });

  it("saves an owner edit and a rejection, and keeps the previous version", async () => {
    const { id } = await projectWith("approved");
    const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    const edited = await editShortsBrief(id, {
      revision: saved.revision,
      creative: { ...goodCreative(), angle: "Open on the two names." },
    });
    expect(edited.status).toBe("pending_review");
    expect(edited.creative.angle).toBe("Open on the two names.");
    const workspace = await readShortsWorkspace(id);
    expect(workspace.previous?.creative.angle).toContain("refusal");
    const rejected = await reviewShortsBrief(id, { decision: "reject", by: "Owner", revision: edited.revision });
    expect(rejected.status).toBe("rejected");
    await expect(reviewShortsBrief(id, { decision: "approve", by: "Studio auto-check", revision: rejected.revision })).rejects.toThrow(/never approves/);
  });

  it("approves only a current brief, then blocks that approval when the allowed claim is revoked", async () => {
    const { id } = await projectWith("approved");
    const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    const approved = await reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: saved.revision });
    expect(approved.status).toBe("approved");
    const project = await readProject(id);
    await writeProject({
      ...project,
      brief: {
        ...project.brief,
        claims: project.brief.claims.map((claim) => claim.authorizationId === saved.facts.allowed[0]?.authorizationId
          ? { ...claim, verified: false }
          : claim),
      },
    });
    const workspace = await readShortsWorkspace(id);
    expect(workspace.brief?.status).toBe("stale");
    expect(workspace.brief?.publicationBlocked).toBe(true);
    expect(workspace.brief?.creative.angle).toContain("refusal");
    await expect(reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: workspace.brief!.revision })).rejects.toThrow(/revoked|stale|changed/);
  });

  it("marks the brief stale when the Master Brief changes and does not delete it", async () => {
    const { id, brief } = await projectWith("approved");
    const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    await writeJsonAtomic(projectFile(id, "master-brief.v1.json"), { ...brief, centralMessage: "A different message." });
    const workspace = await readShortsWorkspace(id);
    expect(workspace.brief?.status).toBe("stale");
    expect(workspace.brief?.creative.takeaway).toBe(saved.creative.takeaway);
    expect(workspace.summary).toBe("Stale");
  });

  it("keeps the other platforms reserved and does not call a GPU tool", () => {
    const root = process.cwd();
    const shorts = readFileSync(path.join(root, "src/lib/platforms/youtube-shorts.ts"), "utf8");
    const route = readFileSync(path.join(root, "src/app/api/projects/[id]/youtube-shorts/route.ts"), "utf8");
    const ui = readFileSync(path.join(root, "src/components/creative-studio/platforms/youtube-shorts/components/youtube-shorts-workspace.tsx"), "utf8");
    const tiktok = readFileSync(path.join(root, "src/components/creative-studio/platforms/tiktok/components/tiktok-workspace.tsx"), "utf8");
    expect(shorts).not.toMatch(/tavilySearch|tavilyExtract/);
    expect(route).not.toMatch(/tavily|comfy|gpu/i);
    expect(shorts).not.toMatch(/generateKeyframe|holdGpu|renderProject/);
    expect(ui.slice(ui.indexOf("useEffect"), ui.indexOf("const brief"))).not.toContain("POST");
    expect(tiktok).toContain("ReservedWorkspace");
    expect(tiktok).toContain("No TikTok generation is implemented.");
  });

  it("walks an approved brief into a labeled mock story and refuses to approve the mock", async () => {
    const { id } = await projectWith("approved");
    const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    await reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: saved.revision });
    const story = await writeMockStory(id);
    expect(story.mock).toBe(true);
    expect(story.lines[0]?.narration).toContain("[Mock]");
    expect(story.shots.length).toBeGreaterThan(0);
    expect(story.cuts.every((cut) => cut.durationS <= story.maxCutS + 1e-6)).toBe(true);
    expect(story.approval.status).not.toBe("approved");
    await expect(reviewShortsStory(id, "approve", "Owner")).rejects.toThrow(/mock/);
  });
});
