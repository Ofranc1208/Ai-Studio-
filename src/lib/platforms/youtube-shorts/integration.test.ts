import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import * as providers from "@/lib/cost/providers";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { BriefSchema, type MasterBrief } from "@/lib/projects/research-files/contract";
import { claimAuthorizationId } from "@/lib/projects/research-files/identity";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { startProject } from "@/lib/projects/start";
import { creativeProblems, type ShortsCreative } from "./head-of-story/contract";
import { handoffFrom } from "@/lib/projects/research-files/handoff";
import {
  editShortsBrief,
  estimateShortsBrief,
  generateShortsBrief,
  readShortsWorkspace,
  reviewShortsBrief,
} from ".";
import { readShortsBrief } from "./head-of-story/store";
import { readShortsStory, reviewShortsStory, saveShortsStory, spokenStoryReady } from "./head-of-story/story";
import { writeSpokenStory } from "./head-of-story/speak";
import { readShortsScreen } from "./screen";
import { acceptResource } from "./production-manager/resources";
import { applyMotionPlan, writeMotionPlan } from "./motion-director/plan";
import { applyVisualPlan, writeVisualPlan } from "./visual-director/plan";
import { rebuildOutline } from "./visual-director/outline";
import { importMotion, resolveMotion, reviewMotion } from "@/lib/library/motion";
import { propsRoot } from "@/lib/library/prop-refs";
import { applyMotionControl, MOTION_UNSUPPORTED } from "@/lib/production/compiler";
import { mkdir, readFile, writeFile } from "node:fs/promises";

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
  const titles = ["The name that did not stick", "Why the chemist lost the name", "A refused name still explains it"] as const;
  return {
    strategy: "The refusal is the interesting part. Curious adults stay for the odd name.",
    opening: "Start from the name that did not stick.",
    progression: "The viewer meets the refused name, then why the refusal matters, then the later vitamin name.",
    payoff: "A rejected name can still explain the discovery.",
    targetDurationSeconds: 40,
    exclude: [],
    claimPlan: [],
    headlineOptions: [...titles],
    recommendedHeadline: titles[0],
    headlineReason: "It names the refusal without giving away the later name.",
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
    expect(creativeProblems({ ...goodCreative(), strategy: "He was a chef." }, handoff!).join(" ")).toMatch(/refused/);
    expect(creativeProblems({ ...goodCreative(), targetDurationSeconds: 90 }, handoff!).join(" ")).toMatch(/50 seconds/);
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
    expect(estimate!.usd).toBeLessThanOrEqual(0.5);
    expect(estimate!.ceilingUsd).toBe(0.5);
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
    expect(saved.creative.strategy).toContain("refusal");
    expect(saved.selectedHeadline).toBe("The name that did not stick");
    const again = await readShortsBrief(id);
    expect(again?.revision).toBe(saved.revision);
    await expect(generateShortsBrief(id, { chat: async () => { throw new Error("provider down"); } })).rejects.toThrow(/Nothing was saved/);
    expect((await readShortsWorkspace(id)).failure?.stage).toBe("provider");
    expect((await readShortsBrief(id))?.revision).toBe(saved.revision);
    expect(search).not.toHaveBeenCalled();
    expect(extract).not.toHaveBeenCalled();
  });

  it("names the contract field and keeps the saved brief when a reply misses the contract", async () => {
    const { id } = await projectWith("approved");
    const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    const reply = JSON.stringify({
      ...goodCreative(),
      strategy: "The name carried sk-supersecretkeyvalue in a sentence.",
      headlineOptions: ["One clear title", "Another clear title", "x".repeat(120)],
    });
    await expect(generateShortsBrief(id, { chat: async () => reply })).rejects.toThrow(/headlineOptions\.2/);
    const workspace = await readShortsWorkspace(id);
    expect(workspace.brief?.revision).toBe(saved.revision);
    expect(workspace.brief?.creative.strategy).toContain("refusal");
    expect(workspace.failure?.stage).toBe("contract");
    expect(workspace.failure?.issues.join(" ")).toMatch(/headlineOptions\.2/);
    expect(workspace.failure?.reply).not.toContain("sk-supersecretkeyvalue");
    expect(workspace.failure?.reply).toContain("[redacted]");
  });

  it("stops before the call when the reserve would pass $0.50 and refuses a second run while one is open", async () => {
    const { id } = await projectWith("approved");
    const chat = vi.fn(async () => JSON.stringify(goodCreative()));
    await expect(generateShortsBrief(id, { chat, reserveUsd: 0.6 })).rejects.toThrow(/\$0\.50/);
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
      creative: { ...goodCreative(), strategy: "Open on the two names." },
      selectedHeadline: "The name that did not stick",
    });
    expect(edited.status).toBe("pending_review");
    expect(edited.creative.strategy).toBe("Open on the two names.");
    const workspace = await readShortsWorkspace(id);
    expect(workspace.previous?.creative.strategy).toContain("refusal");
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
    expect(project.brief.youtubeHeadline).toBe("The name that did not stick");
    expect(project.brief.topic).toBe("How did Godnose miss the name vitamin C?");
    expect(project.script.lines).toHaveLength(0);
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
    expect(workspace.brief?.creative.strategy).toContain("refusal");
    await expect(reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: workspace.brief!.revision })).rejects.toThrow(/revoked|stale|changed/);
  });

  it("marks the brief stale when the Master Brief changes and does not delete it", async () => {
    const { id, brief } = await projectWith("approved");
    const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    await writeJsonAtomic(projectFile(id, "master-brief.v1.json"), { ...brief, centralMessage: "A different message." });
    const workspace = await readShortsWorkspace(id);
    expect(workspace.brief?.status).toBe("stale");
    expect(workspace.brief?.creative.payoff).toBe(saved.creative.payoff);
    expect(workspace.summary).toBe("Stale");
  });

  it("leaves an old-shaped file unreadable and copies its exact bytes before a new brief replaces it", async () => {
    const { id } = await projectWith("approved");
    await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    const old = "{\"schema\":\"studio.youtubeShortsBrief.v1\",\"creative\":{\"angle\":\"kept for the record\"}}\n";
    const current = projectFile(id, "platforms/youtube-shorts/content-brief.v1.json");
    await writeFile(current, old);
    expect(await readShortsBrief(id)).toBeNull();
    await expect(reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: "missing" })).rejects.toThrow(/no YouTube Shorts brief/);
    await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    const previous = await readFile(projectFile(id, "platforms/youtube-shorts/content-brief.previous.json"), "utf8");
    expect(previous).toBe(old);
    expect(await readShortsBrief(id)).not.toBeNull();
  });

  it("keeps the other platforms reserved and does not call a GPU tool", () => {
    const root = process.cwd();
    const shorts = readFileSync(path.join(root, "src/lib/platforms/youtube-shorts/index.ts"), "utf8");
    const route = readFileSync(path.join(root, "src/app/api/projects/[id]/youtube-shorts/route.ts"), "utf8");
    const uiDir = path.join(root, "src/components/creative-studio/platforms/youtube-shorts/components");
    const ui = readFileSync(path.join(uiDir, "youtube-shorts-workspace.tsx"), "utf8");
    const uiFiles = readdirSync(path.join(uiDir, "youtube-shorts-workspace-files"))
      .filter((name) => name.endsWith(".ts") || name.endsWith(".tsx"))
      .map((name) => readFileSync(path.join(uiDir, "youtube-shorts-workspace-files", name), "utf8"))
      .join("\n");
    const screen = `${ui}\n${uiFiles}`;
    const tiktok = readFileSync(path.join(root, "src/components/creative-studio/platforms/tiktok/components/tiktok-workspace.tsx"), "utf8");
    expect(shorts).not.toMatch(/tavilySearch|tavilyExtract/);
    expect(route).not.toMatch(/tavily|comfy|gpu/i);
    expect(shorts).not.toMatch(/generateKeyframe|holdGpu|renderProject/);
    const effect = ui.slice(ui.indexOf("useEffect"), ui.indexOf("}, [projectId, session]"));
    expect(effect).toContain("session.open(projectId)");
    expect(effect).not.toContain("POST");
    expect(effect).not.toContain("generate");
    expect(ui).not.toContain("fetch(");
    expect(screen).toContain("Generate Content Brief");
    expect(screen).toContain("View Foundation and input diagnostics");
    expect(screen).toContain("Head of Story — Results");
    expect(screen).not.toContain("role=\"tablist\"");
    expect(tiktok).toContain("ReservedWorkspace");
    expect(tiktok).toContain("No TikTok generation is implemented.");
  });

  it("refuses to approve a story that is still marked as a mock", async () => {
    const { id } = await projectWith("approved");
    const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    await reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: saved.revision });
    const project = await readProject(id);
    await writeProject({
      ...project,
      script: {
        ...project.script,
        lines: [
          { id: "l1", speaker: null, narration: "[Mock] Opening.", voiceDirection: "", authorizationIds: [] },
          { id: "l2", speaker: null, narration: "[Mock] Progression.", voiceDirection: "", authorizationIds: [] },
          { id: "l3", speaker: null, narration: "[Mock] Payoff.", voiceDirection: "", authorizationIds: [] },
        ],
        source: "youtube-shorts",
        parentBriefRevision: saved.revision,
        mock: true,
      },
      beats: [
        { id: "b1", purpose: "Opening", change: "", question: "", reveal: "", withhold: "", lineIds: ["l1"] },
        { id: "b2", purpose: "Progression", change: "", question: "", reveal: "", withhold: "", lineIds: ["l2"] },
        { id: "b3", purpose: "Payoff", change: "", question: "", reveal: "", withhold: "", lineIds: ["l3"] },
      ],
    });
    await rebuildOutline(id);
    const story = await readShortsStory(id);
    expect(story.mock).toBe(true);
    expect(story.lines[0]?.narration).toContain("[Mock]");
    expect(story.shots.length).toBeGreaterThan(0);
    expect(story.cuts.every((cut) => cut.durationS <= story.maxCutS + 1e-6)).toBe(true);
    expect(story.approval.status).not.toBe("approved");
    await expect(reviewShortsStory(id, "approve", "Owner")).rejects.toThrow(/mock/);
    expect(spokenStoryReady(await readProject(id))).toMatch(/mock/);
    const current = await readProject(id);
    const kept = await saveShortsStory(id, {
      lines: current.script.lines.map((line) => ({ id: line.id, narration: `${line.narration} Kept.`, authorizationIds: line.authorizationIds })),
      beats: current.beats,
    });
    expect(kept.lines.map((line) => line.id)).toEqual(["l1", "l2", "l3"]);
    await expect(saveShortsStory(id, { lines: [{ id: "l9", narration: "Only one paragraph." }], beats: [] })).rejects.toThrow(/b1/);
  });

  it("shows the Master Brief handoff and marks comparisons as not sent", async () => {
    const { id } = await projectWith("approved");
    const workspace = await readShortsWorkspace(id);
    expect(workspace.foundation.ready).toBe(true);
    expect(workspace.foundation.items.find((item) => item.label === "Original story")?.text).toContain("Godnose");
    expect(workspace.foundation.items.find((item) => item.label === "Comparisons")?.state).toBe("missing");
    expect(workspace.foundation.items.find((item) => item.label === "Spoken story input")?.state).toBe("available");
    expect(workspace.foundation.items.some((item) => item.label.startsWith("Claim") && item.state === "not-authorized")).toBe(true);
  });

  it("writes a spoken story from a fake Luna reply, keeps a take when the line changes, and refuses a held or unapproved resource", async () => {
    const { id } = await projectWith("approved");
    const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(goodCreative()) });
    await reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: saved.revision });
    const spoken = `{
      "technique": "continuous",
      "durationS": 12,
      "lines": [{ "id": "l1", "narration": "The label used a nickname.", "authorizationIds": [] }],
      "beats": [{ "id": "b1", "purpose": "Open the mistake.", "change": "", "question": "", "reveal": "", "withhold": "", "lineIds": ["l1"] }]
    }`;
    const story = await writeSpokenStory(id, { chat: async () => spoken });
    expect(story.mock).toBe(false);
    expect(story.lines[0]?.narration).toBe("The label used a nickname.");
    expect(story.targetS).toBeLessThanOrEqual(50);
    await reviewShortsStory(id, "approve", "Owner");
    const approvedProject = await readProject(id);
    const approvedBrief = await readShortsBrief(id);
    expect(spokenStoryReady(approvedProject, approvedBrief)).toBeNull();
    expect(spokenStoryReady(approvedProject, { ...approvedBrief!, status: "stale" })).toMatch(/changed/);
    expect(spokenStoryReady(approvedProject, { ...approvedBrief!, publicationBlocked: true, blockReason: "A factual authorization used by this brief was revoked or no longer matches its evidence." })).toMatch(/revoked/);
    await rebuildOutline(id);
    const outlined = await readProject(id);
    expect(outlined.shots.every((shot) => shot.notes === "")).toBe(true);
    const visual = await writeVisualPlan(id, { chat: async () => JSON.stringify({ pictures: [{ beatId: "b1", shotIds: outlined.shots.map((shot) => shot.id), intent: "The label fills the frame.", framing: "Close on the label, eye level, light from the left.", stillOrMotion: "still", person: "", place: "", wardrobe: "", object: "a jar", personNeed: "none", placeNeed: "none", wardrobeNeed: "none", objectNeed: "create", needsCompanyReference: false }] }) });
    await applyVisualPlan(id, visual);
    const pictured = await readProject(id);
    expect(pictured.shots).toHaveLength(outlined.shots.length);
    expect(pictured.shots.every((shot) => shot.notes.startsWith("The label fills the frame."))).toBe(true);
    const motion = await writeMotionPlan(id, { chat: async () => JSON.stringify({ moves: [{ beatId: "b1", pattern: "hold-still", motionId: "", final: false, note: "A label does not need a body." }] }) });
    expect(motion.moves[0]?.final).toBe(false);
    const project = await readProject(id);
    const first = project.shots[0]!;
    project.shots[0] = { ...first, takes: [{ takeId: "t1", kind: "file", id: null, file: "still.png", sha256: "abc", at: "2026-12-17T00:00:00.000Z", version: null, note: "", recipeId: null, recipeFingerprint: null, promptId: null, seed: null, experimental: false, sourceHash: null }] };
    await writeProject(project);
    const revised = spoken.replace("The label used a nickname.", "The label used a proposed nickname.");
    const again = await writeSpokenStory(id, { chat: async () => revised });
    expect(again.lines[0]?.narration).toContain("proposed");
    expect(again.shots[0]?.imageStatus).toBe("pending_review");
    const kept = await readProject(id);
    expect(kept.shots[0]?.takes).toHaveLength(1);

    await expect(acceptResource(id, { kind: "wardrobe", id: "everyday-masculine" })).rejects.toThrow(/held/);
    const propDir = path.join(propsRoot(), "supplement-bottle");
    await mkdir(propDir, { recursive: true });
    await writeFile(path.join(propDir, "ref_v1.png"), Buffer.from("png"));
    await writeFile(path.join(propDir, "prop.json"), JSON.stringify({ name: "Supplement bottle", file: "ref_v1.png", approval: { status: "pending_review" } }));
    await expect(acceptResource(id, { kind: "prop", id: "supplement-bottle" })).rejects.toThrow(/not an approved/);
    await writeFile(path.join(propDir, "prop.json"), JSON.stringify({ name: "Supplement bottle", file: "ref_v1.png", approval: { status: "approved" } }));
    const attached = await acceptResource(id, { kind: "prop", id: "supplement-bottle", origin: "company" });
    expect(attached.continuity.props.find((prop) => prop.id === "supplement-bottle")?.sheetFile).toBe("ref_v1.png");
    expect(attached.continuity.props.find((prop) => prop.id === "supplement-bottle")?.origin).toBe("company");

    const source = path.join(propDir, "walk.mp4");
    await writeFile(source, Buffer.from("mp4"));
    const imported = await importMotion({ id: "walk-to-camera", title: "Walk to camera", sourceFile: source, source: "owner recording", license: { status: "owner", note: "Filmed by the owner." }, durationS: 4, workflows: [] });
    expect(imported.approval.status).toBe("pending_review");
    expect(await resolveMotion("walk-to-camera")).toBeNull();
    await expect(reviewMotion("walk-to-camera", "approve", "Studio auto-check")).rejects.toThrow(/owner/);
    await reviewMotion("walk-to-camera", "approve", "Owner");
    const resolved = await resolveMotion("walk-to-camera");
    expect(resolved?.file).toContain("preview.mp4");
    await applyMotionPlan(id, { moves: [{ beatId: "b1", pattern: "walk", motionId: "walk-to-camera", final: false, note: "Walks toward the camera." }] });
    const viewed = await readProject(id);
    expect(viewed.shots[0]?.motionId).toBe("walk-to-camera");
    const storyView = await readShortsScreen(id);
    expect(storyView.shots[0]?.motionWarning).toContain("motionUnsupported");
    expect(storyView.animatic.kind).toBe("stills-and-voice");
    expect(applyMotionControl([], { supported: false }).join(" ")).toBe(MOTION_UNSUPPORTED);
    const reloaded = await readProject(id);
    expect(reloaded.script.lines[0]?.narration).toContain("proposed");
  });
});
