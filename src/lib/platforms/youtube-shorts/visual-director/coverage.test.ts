import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { BriefSchema, type MasterBrief } from "@/lib/projects/research-files/contract";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { startProject } from "@/lib/projects/start";
import { generateShortsBrief, reviewShortsBrief } from "..";
import { reviewShortsStory } from "../head-of-story/story";
import { readShortsBrief, replaceShortsBrief } from "../head-of-story/store";
import { writeSpokenStory } from "../head-of-story/speak";
import { pendingApproval } from "@/lib/quality/approval";
import { shortsBriefResponseSchema, type ShortsCreative } from "../head-of-story/contract";
import { pictureNote, visualProblems, VisualProposalSchema, type VisualProposal } from "./contract";
import { visualContext } from "./context";
import { loadVisualInstruction } from "./instructions";
import { applyVisualPlan, readVisualRecord, VISUAL_REVISION_PIN, visualDirectionCurrent, writeVisualPlan } from "./plan";
import { rebuildOutline } from "./outline";

const STORY = "A chemist proposed a name. The story says the name was refused.";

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

function picture(over: Partial<VisualProposal["pictures"][number]> = {}): VisualProposal["pictures"][number] {
  return {
    beatId: "b1",
    shotIds: ["s01"],
    intent: "The label fills the frame.",
    framing: "Close on the label, eye level, light from the left.",
    stillOrMotion: "still",
    continuity: "",
    person: "",
    place: "",
    wardrobe: "",
    object: "",
    personNeed: "none",
    placeNeed: "none",
    wardrobeNeed: "none",
    objectNeed: "none",
    needsCompanyReference: false,
    ...over,
  };
}

async function readyProject(topic: string, headline: string, narration: string) {
  const started = await startProject(topic, "zynava", "Zynava", {
    displayName: headline,
    skipTitleLlm: true,
    decisionId: `decision-${headline.replaceAll(" ", "-").toLowerCase()}`,
    originalTopic: STORY,
    storyOrigin: "owner",
    ownerDirection: "Keep it plain.",
  });
  const id = started.project.id;
  const project = await readProject(id);
  await writeJsonAtomic(projectFile(id, "master-brief.v1.json"), master(project.topicDecision!.decisionId, topic));
  const saved = await generateShortsBrief(id, { chat: async () => JSON.stringify(creative(headline)) });
  await reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: saved.revision });
  await writeSpokenStory(id, { chat: async () => JSON.stringify({
    technique: "continuous",
    durationS: 12,
    lines: [{ id: "l1", narration, authorizationIds: [] }],
    beats: [{ id: "b1", purpose: "Open the refusal.", change: "", question: "", reveal: "", withhold: "", lineIds: ["l1"] }],
  }) });
  await reviewShortsStory(id, "approve", "Owner");
  const outlined = await readProject(id);
  outlined.format.maxCutS = 0.5;
  await writeProject(outlined);
  await rebuildOutline(id);
  return id;
}

function shot(id: string, beat = "b1", notes = ""): { id: string; beat: string; notes: string; selectedTakeId: string | null; approval: { status: string } } {
  return { id, beat, notes, selectedTakeId: null, approval: { status: "pending_review" } };
}

describe("Visual Director coverage", () => {
  useTempLibrary();

  it("loads only the visual pair and keeps the method free of a project", async () => {
    const visual = await loadVisualInstruction();
    expect(visual.text).toContain("Visual Director methodology");
    expect(visual.text).toContain("YouTube Shorts visual direction");
    expect(visual.text).not.toContain("YouTube Shorts spoken story");
    expect(visual.text).not.toContain("YouTube Shorts motion direction");
    expect(visual.text).not.toMatch(/zynava|godnose|comfyui|qwen|ltx-/i);
    const root = process.cwd();
    const sources = ["context.ts", "plan.ts", "instructions.ts", "contract.ts"].map((name) => readFileSync(path.join(root, "src/lib/platforms/youtube-shorts/visual-director", name), "utf8")).join("\n");
    expect(sources).not.toMatch(/recipeCapabilities|loadRecipe|production-manager|motion-director/);
  });

  it("treats several shots on one picture as one hold and refuses a gap, a clash, or an approved take", () => {
    const hold = { pictures: [picture({ shotIds: ["s01", "s02"] })] };
    expect(visualProblems(hold, [shot("s01"), shot("s02")])).toEqual([]);
    expect(pictureNote(hold.pictures[0]!)).toContain("The label fills the frame.");
    const missing = { pictures: [picture({ shotIds: ["s01"] })] };
    expect(visualProblems(missing, [shot("s01"), shot("s02")]).join(" ")).toMatch(/s02 has no picture/);
    const unknown = { pictures: [picture({ shotIds: ["s99"] })] };
    expect(visualProblems(unknown, [shot("s01")]).join(" ")).toMatch(/s99 is not on the timeline/);
    const doubled = { pictures: [picture({ shotIds: ["s01"] }), picture({ shotIds: ["s01"], intent: "A second view of the same label." })] };
    expect(visualProblems(doubled, [shot("s01")]).join(" ")).toMatch(/covered by more than one picture/);
    const approved = { pictures: [picture()] };
    const kept = shot("s01");
    kept.selectedTakeId = "t1";
    kept.approval = { status: "approved" };
    kept.notes = "The earlier direction.";
    expect(visualProblems(approved, [kept]).join(" ")).toMatch(/approved selected take/);
    const several = picture({
      person: "a presenter",
      personNeed: "reuse",
      wardrobe: "a work coat",
      wardrobeNeed: "review",
      object: "a glass jar",
      objectNeed: "create",
    });
    expect(visualProblems({ pictures: [several] }, [shot("s01")])).toEqual([]);
  });

  it("gives two projects the same method and different stories, and refuses a stale or conflicting apply", async () => {
    const first = await readyProject("How a refused name still explains the later one", "The name that did not stick", "The label used a nickname.");
    const second = await readyProject("How a second refusal still explains the later one", "The refusal that stayed useful", "The second label used a nickname.");
    const [left, right, instruction] = await Promise.all([visualContext(first), visualContext(second), loadVisualInstruction()]);
    expect(left?.system).toBe(instruction.text);
    expect(right?.system).toBe(instruction.text);
    expect(left?.user).toContain("The name that did not stick");
    expect(right?.user).toContain("The refusal that stayed useful");
    expect(left?.user).not.toBe(right?.user);
    expect(left?.user).toContain("A separate motion, pose, or depth video is not available.");
    expect(`${left?.system}\n${left?.user}`).not.toMatch(/qwen|ltx-|comfyui|workflow\.json/i);

    const outlined = await readProject(first);
    const proposal = { pictures: [picture({ shotIds: outlined.shots.map((item) => item.id), person: "a presenter", personNeed: "reuse" as const, wardrobe: "a work coat", wardrobeNeed: "review" as const, object: "a glass jar", objectNeed: "create" as const })] };
    const firstSaved = await writeVisualPlan(first, { chat: async () => JSON.stringify(proposal) });
    const firstRecord = await readVisualRecord(first);
    const replaced = await writeVisualPlan(first, { chat: async () => JSON.stringify({ pictures: [picture({ shotIds: outlined.shots.map((item) => item.id), intent: "A second held picture." })] }) });
    const previous = JSON.parse(readFileSync(projectFile(first, "platforms/youtube-shorts/visual-plan.previous.json"), "utf8")) as { revision: string };
    const archived = readdirSync(projectFile(first, "platforms/youtube-shorts")).filter((name) => name.startsWith("visual-plan.rev.") && !name.includes(".previous"));
    expect(previous.revision).toBe(firstRecord?.revision);
    expect(archived.length).toBeGreaterThan(0);
    expect(replaced.pictures[0]?.intent).toBe("A second held picture.");
    const kept = await readProject(first);
    expect(kept.script.lines.map((line) => line.narration)).toEqual(outlined.script.lines.map((line) => line.narration));
    expect(kept.shots.map((shot) => [shot.id, shot.beat, shot.durationS])).toEqual(outlined.shots.map((shot) => [shot.id, shot.beat, shot.durationS]));
    const saved = replaced;
    expect(saved.pictures[0]?.shotIds.length).toBe(outlined.shots.length);
    expect(firstSaved.pictures[0]?.intent).toBe("The label fills the frame.");
    const record = await readVisualRecord(first);
    expect(record?.representation).toMatch(/one still/i);
    await applyVisualPlan(first, saved);
    const applied = await readProject(first);
    expect(applied.shots).toHaveLength(outlined.shots.length);
    expect(new Set(applied.shots.map((item) => item.notes)).size).toBe(1);
    expect(applied.visualDirection.approval.status).toBe("approved");
    expect(applied.visualDirection.approval.pins?.[VISUAL_REVISION_PIN]).toBe(record?.revision);
    expect(applied.shots.every((item) => item.approval.status === "pending_review" && item.imageApproval.status === "pending_review")).toBe(true);
    expect(visualDirectionCurrent(applied, record)).toBe(true);
    expect(visualDirectionCurrent(await readProject(first), await readVisualRecord(first))).toBe(true);

    const gap = { pictures: [picture({ shotIds: ["s01"] })] };
    if (outlined.shots.length > 1) {
      await expect(writeVisualPlan(first, { chat: async () => JSON.stringify(gap) })).rejects.toThrow(/Nothing was saved/);
    }
    const current = await readProject(first);
    current.script = { ...current.script, lines: current.script.lines.map((line) => ({ ...line, narration: `${line.narration} Revised.` })) };
    await writeProject(current);
    await expect(applyVisualPlan(first, saved)).rejects.toThrow(/spoken story changed/);
    const untouched = await readProject(first);
    expect(untouched.shots[0]?.notes).toBe(applied.shots[0]?.notes);

    const blocked = await readProject(first);
    const target = blocked.shots[0]!;
    blocked.shots[0] = {
      ...target,
      selectedTakeId: "t1",
      approval: { ...target.approval, status: "approved", by: "Owner", at: "2026-12-18T00:00:00.000Z" },
      notes: "Owner direction.",
      takes: [{ takeId: "t1", kind: "file", id: null, file: "still.png", sha256: "abc", at: "2026-12-17T00:00:00.000Z", version: null, note: "", recipeId: null, recipeFingerprint: null, promptId: null, seed: null, experimental: false, sourceHash: null }],
    };
    blocked.script = { ...applied.script };
    await writeProject(blocked);
    const fresh = await readVisualRecord(first);
    expect(fresh).not.toBeNull();
    await writeProject({ ...blocked, script: applied.script, shots: blocked.shots.map((item) => item.id === target.id ? { ...item, notes: "Owner direction." } : item) });
    // The narration was restored, but the timeline notes differ from the saved picture, and the take is approved.
    const restored = await readProject(first);
    restored.script = applied.script;
    await writeProject(restored);
    await expect(applyVisualPlan(first, saved)).rejects.toThrow(/approved selected take|Nothing was saved/);
    expect((await readProject(first)).shots[0]?.notes).toBe("Owner direction.");
    expect(pendingApproval().status).toBe("pending_review");
  });

  it("refuses a proposal when the title or strategy changes and the spoken lines stay", async () => {
    const started = await startProject("How a third refusal still explains the later one", "zynava", "Zynava", {
      displayName: "A title that can change",
      skipTitleLlm: true,
      decisionId: "decision-title-can-change",
      originalTopic: STORY,
      storyOrigin: "owner",
      ownerDirection: "Keep it plain.",
    });
    const id = started.project.id;
    const project = await readProject(id);
    await writeJsonAtomic(projectFile(id, "master-brief.v1.json"), master(project.topicDecision!.decisionId, project.brief.topic));
    const savedBrief = await generateShortsBrief(id, { chat: async () => JSON.stringify(creative("The name that can change")) });
    await reviewShortsBrief(id, { decision: "approve", by: "Owner", revision: savedBrief.revision });
    await writeSpokenStory(id, { chat: async () => JSON.stringify({
      technique: "continuous",
      durationS: 12,
      lines: [{ id: "l1", narration: "The label used a nickname.", authorizationIds: [] }],
      beats: [{ id: "b1", purpose: "Open the refusal.", change: "", question: "", reveal: "", withhold: "", lineIds: ["l1"] }],
    }) });
    await reviewShortsStory(id, "approve", "Owner");
    await rebuildOutline(id);
    const outlined = await readProject(id);
    const proposal = { pictures: [picture({ shotIds: outlined.shots.map((item) => item.id) })] };
    const saved = await writeVisualPlan(id, { chat: async () => JSON.stringify(proposal) });
    await applyVisualPlan(id, saved);
    const applied = await readProject(id);
    const notes = applied.shots.map((item) => item.notes);
    const lineText = applied.script.lines.map((line) => line.narration);
    const timeline = applied.shots.map((item) => [item.id, item.beat, item.durationS]);

    const approved = await readShortsBrief(id);
    expect(approved?.status).toBe("approved");
    await replaceShortsBrief(id, { ...approved!, selectedHeadline: "A different truthful title" });
    const titled = await readProject(id);
    titled.brief = { ...titled.brief, youtubeHeadline: "A different truthful title" };
    await writeProject(titled);
    await expect(applyVisualPlan(id, saved)).rejects.toThrow(/selected title changed/);
    const afterTitle = await readProject(id);
    expect(afterTitle.shots.map((item) => item.notes)).toEqual(notes);
    expect(afterTitle.script.lines.map((line) => line.narration)).toEqual(lineText);
    expect(afterTitle.shots.map((item) => [item.id, item.beat, item.durationS])).toEqual(timeline);

    const current = await readShortsBrief(id);
    await replaceShortsBrief(id, {
      ...current!,
      selectedHeadline: approved!.selectedHeadline,
      revision: "revised-strategy",
      creative: { ...current!.creative, strategy: "A different strategy for the same spoken lines." },
    });
    const rebound = await readProject(id);
    rebound.script = { ...rebound.script, parentBriefRevision: "revised-strategy" };
    rebound.brief = { ...rebound.brief, youtubeHeadline: approved!.selectedHeadline };
    await writeProject(rebound);
    await expect(applyVisualPlan(id, saved)).rejects.toThrow(/content brief changed/);
    const afterStrategy = await readProject(id);
    expect(afterStrategy.shots.map((item) => item.notes)).toEqual(notes);
    expect(afterStrategy.script.lines.map((line) => line.narration)).toEqual(lineText);
    expect(afterStrategy.shots.map((item) => [item.id, item.beat, item.durationS])).toEqual(timeline);
  });

  it("projects the visual contract through the existing structured-output schema", () => {
    const schema = shortsBriefResponseSchema(VisualProposalSchema) as {
      properties: { pictures: { items: { properties: { needsCompanyReference: { type: string }; place: { type: string; maxLength: number }; intent: { type: string; minLength: number; maxLength: number } } } } };
    };
    expect(schema.properties.pictures.items.properties.needsCompanyReference.type).toBe("boolean");
    expect(schema.properties.pictures.items.properties.place).toMatchObject({ type: "string", maxLength: 300 });
    expect(schema.properties.pictures.items.properties.intent).toMatchObject({ type: "string", minLength: 1, maxLength: 300 });
    const sentence = "a".repeat(300);
    expect(VisualProposalSchema.safeParse({ pictures: [{ ...picture(), place: sentence, wardrobe: sentence, object: sentence }] }).success).toBe(true);
    expect(VisualProposalSchema.safeParse({ pictures: [{ ...picture(), object: "a".repeat(301) }] }).success).toBe(false);
  });

  it("pins one revision and keeps a replacement that arrives during approval off the project", async () => {
    const id = await readyProject("How a fourth refusal still explains the later one", "The revision that stayed put", "The fourth label used a nickname.");
    const outlined = await readProject(id);
    const shotIds = outlined.shots.map((item) => item.id);
    const notesBefore = outlined.shots.map((item) => item.notes);
    const proposal = { pictures: [picture({ shotIds })] };
    const saved = await writeVisualPlan(id, { chat: async () => JSON.stringify(proposal) });
    await applyVisualPlan(id, saved, { decision: "reject", by: "Owner" });
    const rejected = await readProject(id);
    expect(rejected.shots.map((item) => item.notes)).toEqual(notesBefore);
    expect(rejected.visualDirection.approval.status).toBe("rejected");
    expect(rejected.visualDirection.approval.pins).toBeUndefined();
    expect(visualDirectionCurrent(rejected, await readVisualRecord(id))).toBe(false);

    await applyVisualPlan(id, saved, { decision: "approve", by: "Owner" });
    const approved = await readProject(id);
    const approvedRecord = await readVisualRecord(id);
    const acceptedNotes = approved.shots.map((item) => item.notes);
    expect(approved.visualDirection.approval.status).toBe("approved");
    expect(approved.visualDirection.approval.by).toBe("Owner");
    expect(approved.visualDirection.approval.pins?.[VISUAL_REVISION_PIN]).toBe(approvedRecord?.revision);
    expect(acceptedNotes.every((note) => note === pictureNote(saved.pictures[0]!))).toBe(true);
    expect(approved.shots.every((item) => item.approval.status === "pending_review" && item.imageApproval.status === "pending_review")).toBe(true);
    expect(visualDirectionCurrent(await readProject(id), await readVisualRecord(id))).toBe(true);

    const stripped = await readProject(id);
    const approval = { ...stripped.visualDirection.approval };
    delete approval.pins;
    await writeProject({ ...stripped, visualDirection: { approval } });
    const unpinned = await readProject(id);
    expect(unpinned.visualDirection.approval.status).toBe("approved");
    expect(unpinned.shots.map((item) => item.notes)).toEqual(acceptedNotes);
    expect(visualDirectionCurrent(unpinned, await readVisualRecord(id))).toBe(false);
    await writeProject({ ...unpinned, visualDirection: approved.visualDirection });

    const replacement = await writeVisualPlan(id, { chat: async () => JSON.stringify({ pictures: [picture({ shotIds, intent: "A replacement picture." })] }) });
    const replaced = await readProject(id);
    const replacedRecord = await readVisualRecord(id);
    expect(replaced.shots.map((item) => item.notes)).toEqual(acceptedNotes);
    expect(replaced.visualDirection.approval.pins?.[VISUAL_REVISION_PIN]).toBe(approvedRecord?.revision);
    expect(replacedRecord?.revision).not.toBe(approvedRecord?.revision);
    expect(replaced.shots[0]?.notes).not.toBe(pictureNote(replacement.pictures[0]!));
    expect(visualDirectionCurrent(replaced, replacedRecord)).toBe(false);

    await expect(applyVisualPlan(id, replacement, { decision: "approve", by: "Owner" }, {
      beforeWrite: async () => {
        await writeVisualPlan(id, { chat: async () => JSON.stringify({ pictures: [picture({ shotIds, intent: "A picture that arrived during approval." })] }) });
      },
    })).rejects.toThrow(/changed during review/);
    const raced = await readProject(id);
    const racedRecord = await readVisualRecord(id);
    expect(raced.shots.map((item) => item.notes)).toEqual(acceptedNotes);
    expect(raced.visualDirection.approval.pins?.[VISUAL_REVISION_PIN]).toBe(approvedRecord?.revision);
    expect(raced.visualDirection.approval.pins?.[VISUAL_REVISION_PIN]).not.toBe(racedRecord?.revision);
    expect(racedRecord?.proposal.pictures[0]?.intent).toBe("A picture that arrived during approval.");
    expect(visualDirectionCurrent(raced, racedRecord)).toBe(false);
  });
});
