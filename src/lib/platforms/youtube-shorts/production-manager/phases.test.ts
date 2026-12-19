import { describe, expect, it, vi } from "vitest";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { decide } from "@/lib/quality/approval";
import { sha256 } from "@/lib/media/hash";
import { plan } from "@/lib/testing/project-fixture";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { importDirectorDoc } from "@/lib/director/apply";
import { parseDirector } from "@/lib/director/parse";
import { makeTextCards } from "@/lib/projects/cards";
import { generateShot } from "@/lib/projects/generate";
import { attachToShot } from "@/lib/projects/attach";
import { chooseCandidate } from "@/lib/projects/edit-shot";
import { replaceShotImage } from "@/lib/projects/replace-image";
import { reviewShot } from "@/lib/projects/review";
import { storyboardPlan } from "@/lib/projects/storyboard";
import { locationDir } from "@/lib/locations/store";
import { createProject, projectDir, projectFile, readProject, writeProject } from "@/lib/projects/store";
import { setCast } from "@/lib/projects/cast";
import { pictureNote } from "../visual-director/contract";
import { bindResource } from "./assign";
import { handToMotion, motionBlock } from "./handoff";
import { inspectPictures, shotWithStillRecipe } from "./preview";
import { generatePicture, adoptRecoveredStill, reviewPicture } from "./stills";
import type { PictureInput } from "./requirements";

let duringRun: (() => Promise<void>) | null = null;
const uploadedBytes: Array<{ name: string; hash: string }> = [];
let lastWorkflow = "";
vi.mock("@/lib/comfy/client", () => ({}));
vi.mock("@/lib/comfy/jobs", async (orig) => ({
  ...(await orig<typeof import("@/lib/comfy/jobs")>()),
  uploadUnique: async (bytes: Buffer, name: string) => {
    uploadedBytes.push({ name, hash: sha256(bytes) });
    return { ref: `studio/projects/${name}` };
  },
  runWorkflow: async (workflow: unknown, options: { filenamePrefix: string }) => {
    lastWorkflow = JSON.stringify(workflow);
    if (duringRun) await duringRun();
    const name = options.filenamePrefix.split("/").pop();
    return { promptId: "prompt-outline", output: { filename: `${name}_00001_.png`, subfolder: "", type: "output" }, bytes: png(), elapsedMs: 1 };
  },
}));
vi.mock("@/lib/recipes/preflight", async (orig) => ({
  ...(await orig<typeof import("@/lib/recipes/preflight")>()),
  assertModelFiles: async () => {},
  assertQueueIdle: async () => {},
}));

function frame(over: Partial<PictureInput> = {}): PictureInput {
  return {
    beatId: "b1", shotIds: ["s01", "s02"], intent: "A jar sits on the bench.", framing: "Close, eye level.", stillOrMotion: "still", continuity: "",
    person: "", place: "", wardrobe: "", object: "", personNeed: "none", placeNeed: "none", wardrobeNeed: "none", objectNeed: "none", ...over,
  };
}

describe("picture stills and motion handoff", () => {
  useTempLibrary();

  it("generates one shared still, keeps an approved still, and refuses a duplicate submission", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
    ] }));
    let calls = 0;
    const produce = async () => {
      calls += 1;
      return { file: "shots/one.png", sha256: "abc" };
    };
    await generatePicture("demo", { shotIds: ["s01", "s02"], revision: "rev-a", pictures: [frame()], produce });
    const saved = await readProject("demo");
    expect(calls).toBe(1);
    expect(saved.shots.map((shot) => shot.startImage?.file)).toEqual(["shots/one.png", "shots/one.png"]);
    expect(saved.shots.every((shot) => shot.startImage?.note === "visual:rev-a")).toBe(true);
    expect(saved.shots.every((shot) => shot.imageApproval.status === "pending_review")).toBe(true);
    expect(saved.shots.every((shot) => shot.selectedTakeId === null)).toBe(true);
    await expect(generatePicture("demo", { shotIds: ["s01", "s02"], revision: "rev-a", pictures: [frame()], produce })).rejects.toThrow(/already has a still/);
    expect(calls).toBe(1);
    const approved = await readProject("demo");
    await writeProject({
      ...approved,
      shots: approved.shots.map((shot) => ({
        ...shot,
        imageApproval: decide({ decision: "approve", by: "Owner", pins: { "shot.image": "abc" }, at: "2026-12-18T00:00:00.000Z" }),
      })),
    });
    await expect(generatePicture("demo", { shotIds: ["s01", "s02"], revision: "rev-a", pictures: [frame()], regenerate: true, produce })).rejects.toThrow(/approved still/);
    expect(calls).toBe(1);
    expect((await readProject("demo")).shots[0]!.startImage?.file).toBe("shots/one.png");
  });

  it("does not share an image when generation fails, and composes lettering once", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
    ] }));
    await expect(generatePicture("demo", {
      shotIds: ["s01", "s02"], revision: "rev-a", pictures: [frame()],
      produce: async () => { throw new Error("compiler failed"); },
    })).rejects.toThrow(/compiler failed/);
    expect((await readProject("demo")).shots.every((shot) => shot.startImage === null)).toBe(true);
    let cards = 0;
    await generatePicture("demo", {
      shotIds: ["s01", "s02"],
      revision: "rev-b",
      pictures: [frame({ object: "A card reading “Vitamin C?”", objectNeed: "create" })],
      render: async (args) => { cards += 1; await writeFile(args.at(-1)!, png()); },
    });
    const card = await readProject("demo");
    expect(cards).toBe(1);
    expect(card.shots.map((shot) => shot.technique)).toEqual(["graphic", "graphic"]);
    expect(card.shots.map((shot) => shot.startImage?.file)).toEqual(["cards/s01-picture.png", "cards/s01-picture.png"]);
    expect(card.shots[0]!.imageApproval.status).toBe("pending_review");
    expect(card.shots.every((shot) => shot.recipe === null)).toBe(true);
    expect(card.shots.every((shot) => shot.candidates[0]?.recipeId === "text-card")).toBe(true);
    expect(card.shots[0]!.startImage?.sha256).toBe(card.shots[1]!.startImage?.sha256);
    expect(card.history.at(-1)?.event).toBe("picture_card");
    expect(new Set(card.shots.map((shot) => shot.id))).toEqual(new Set(["s01", "s02"]));
  });

  it("assigns one picture without copying the actor, and hands only an approved current still to motion", async () => {
    await seedActor("lead");
    await seedActor("second");
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
      { id: "s03", order: 3, durationS: 2, technique: "still-motion" },
    ] }));
    await setCast("demo", [{ actorId: "lead", role: "chemist" }, { actorId: "second", role: "researcher" }], new Date().toISOString(), { apply: false });
    const casted = await readProject("demo");
    expect(casted.shots.every((shot) => shot.refs.characterId === null)).toBe(true);
    const assigned = bindResource(casted, { shotIds: ["s01"], actorId: "lead", withIds: ["second"], visualRevision: "rev-a" });
    expect(assigned.shots.find((shot) => shot.id === "s01")!.refs).toMatchObject({ characterId: "lead", with: ["second"] });
    expect(assigned.shots.find((shot) => shot.id === "s03")!.refs.characterId).toBeNull();
    expect(assigned.shots.find((shot) => shot.id === "s01")!.lock.visualRevision).toBe("rev-a");
    await writeProject(assigned);
    const image = { kind: "file" as const, id: null, file: "shots/one.png", sha256: "abc", version: 1, note: "visual:rev-a" };
    const approved = decide({ decision: "approve", by: "Owner", pins: { "shot.image": "abc" }, at: "2026-12-18T00:00:00.000Z" });
    const current = await readProject("demo");
    await writeProject({
      ...current,
      shots: current.shots.map((shot) => shot.id === "s02"
        ? { ...shot, startImage: image, imageApproval: approved }
        : shot.id === "s03"
          ? { ...shot, startImage: { ...image, note: "visual:older" }, imageApproval: approved }
          : shot),
    });
    const result = await handToMotion("demo", [
      frame({ shotIds: ["s01"], stillOrMotion: "still" }),
      frame({ beatId: "b2", shotIds: ["s02"], stillOrMotion: "motion", intent: "The jar slides into the light." }),
      frame({ beatId: "b3", shotIds: ["s03"], stillOrMotion: "motion", intent: "A second move." }),
    ], "rev-a");
    expect(result.handed).toEqual(["s02"]);
    expect(result.waiting.join(" ")).toMatch(/s03/);
    const after = await readProject("demo");
    expect(after.shots.map((shot) => shot.technique)).toEqual(["still-motion", "broll-i2v", "still-motion"]);
    expect(after.shots.map((shot) => shot.id)).toEqual(["s01", "s02", "s03"]);
    expect(after.shots[1]!.motionPrompt).toBe("The jar slides into the light.");
    expect(motionBlock(after.shots[0]!, "rev-a")).toMatch(/no still/);
  });

  it("plans the existing still recipe for an outline shot and does not save it", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion", notes: "A glass jar on a bench." }] }));
    const project = await readProject("demo");
    const [row] = await inspectPictures(project, [frame({ shotIds: ["s01"], place: "a quiet bench", placeNeed: "create" })], false);
    expect(row?.recipe?.id).toBe("z-image-turbo-portrait");
    expect(row?.resolution).toEqual({ width: 1088, height: 1920 });
    expect(row?.prompt).toMatch(/glass jar/);
    expect(row?.limits.join(" ")).not.toMatch(/no keyframe recipe/);
    const stored = (await readProject("demo")).shots[0]!;
    expect(stored.recipe).toBeNull();
    expect(stored.imagePrompt).toBe("");
    const prepared = shotWithStillRecipe(project, project.shots[0]!);
    await writeProject({ ...project, shots: project.shots.map((shot) => shot.id === "s01" ? prepared : shot) });
    const dry = await generateShot("demo", "s01", { step: "keyframe", dryRun: true }) as { recipe: { id: string }; record?: { compiled: { image: string } } };
    expect(dry.recipe.id).toBe(row?.recipe?.id);
    expect(dry.record?.compiled.image).toBe(row?.prompt);
    expect((await readProject("demo")).shots[0]!.recipe?.id).toBe("z-image-turbo-portrait");
  });

  it("plans and saves an outline shot the same way preview does, without saving the recipe first", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion", notes: "A glass jar on a bench." },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion", notes: "A glass jar on a bench." },
    ] }));
    const project = await readProject("demo");
    expect(project.shots.every((shot) => shot.recipe === null && shot.imagePrompt === "")).toBe(true);
    const [row] = await inspectPictures(project, [frame()], false);
    expect(row?.recipe?.id).toBe("z-image-turbo-portrait");
    expect(row?.prompt).toMatch(/glass jar/);
    expect(row?.resolution).toEqual({ width: 1088, height: 1920 });
    duringRun = async () => {
      const mid = await readProject("demo");
      expect(mid.shots.every((shot) => shot.recipe === null && shot.imagePrompt === "" && shot.startImage === null)).toBe(true);
    };
    await generatePicture("demo", { shotIds: ["s01", "s02"], revision: "rev-a", pictures: [frame()] });
    duringRun = null;
    const saved = await readProject("demo");
    const primary = saved.shots[0]!;
    expect(primary.recipe?.id).toBe(row?.recipe?.id);
    expect(primary.recipe?.inputs).toMatchObject({ width: row?.resolution.width, height: row?.resolution.height });
    expect(primary.imagePrompt).toMatch(/glass jar/);
    expect(saved.shots[1]!.recipe).toBeNull();
    expect(saved.shots.map((shot) => shot.startImage?.sha256)).toEqual([primary.startImage?.sha256, primary.startImage?.sha256]);
    expect(saved.shots.every((shot) => shot.imageApproval.status === "pending_review")).toBe(true);
    const recordPath = primary.candidates[0]?.recordFile;
    expect(recordPath).toBeTruthy();
    const record = JSON.parse(await readFile(projectFile("demo", recordPath!), "utf8")) as {
      compiled: { image: string };
      recipe: { id: string };
      references: { plan: { slots: Array<{ key: string }> } };
    };
    expect(record.compiled.image).toBe(row?.prompt);
    expect(record.recipe.id).toBe(row?.recipe?.id);
    expect(record.references.plan.slots.map((slot) => slot.key)).toEqual((row?.references ?? []).map((slot) => slot.key));
  });

  it("regenerates a still whose approval pins no longer match", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }] }));
    const project = await readProject("demo");
    await writeProject({
      ...project,
      shots: project.shots.map((shot) => ({
        ...shot,
        startImage: { kind: "file" as const, id: null, file: "shots/one.png", sha256: "abc", version: 1, note: "visual:rev-a" },
        imageApproval: decide({ decision: "approve", by: "Owner", pins: { "shot.image": "old" }, at: "2026-12-18T00:00:00.000Z" }),
      })),
    });
    let calls = 0;
    await generatePicture("demo", {
      shotIds: ["s01"], revision: "rev-a", pictures: [frame({ shotIds: ["s01"] })], regenerate: true,
      produce: async () => {
        calls += 1;
        return { file: "shots/two.png", sha256: "def" };
      },
    });
    expect(calls).toBe(1);
    const replaced = await readProject("demo");
    expect(replaced.shots[0]!.startImage).toMatchObject({ file: "shots/two.png", sha256: "def", kind: "file" });
    expect(replaced.shots[0]!.imageApproval.status).toBe("pending_review");
  });

  it("approves or rejects every shared shot in one write and leaves a different file untouched", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
      { id: "s03", order: 3, durationS: 2, technique: "still-motion" },
    ] }));
    const rel = "shots/one.png";
    const bytes = png();
    await mkdir(path.dirname(projectFile("demo", rel)), { recursive: true });
    await writeFile(projectFile("demo", rel), bytes);
    const image = { kind: "file" as const, id: null, file: rel, sha256: sha256(bytes), version: 1, note: "visual:rev-a" };
    const project = await readProject("demo");
    await writeProject({
      ...project,
      shots: project.shots.map((shot) => shot.id === "s03"
        ? { ...shot, startImage: { ...image, file: "shots/other.png", sha256: "fff" } }
        : { ...shot, startImage: image }),
    });
    const pictures = [frame({ shotIds: ["s01", "s02", "s03"] }), frame({ shotIds: ["s01", "s02"] })];
    await expect(reviewPicture("demo", ["s01", "s02", "s03"], pictures, { decision: "approve", by: "Owner" })).rejects.toThrow(/does not share/);
    expect((await readProject("demo")).shots.every((shot) => shot.imageApproval.status !== "approved")).toBe(true);
    const approved = await reviewPicture("demo", ["s01", "s02"], pictures, { decision: "approve", by: "Owner" });
    expect(approved.shots.filter((shot) => shot.id !== "s03").every((shot) => shot.imageApproval.status === "approved")).toBe(true);
    expect(approved.shots.find((shot) => shot.id === "s03")!.imageApproval.status).not.toBe("approved");
    const rejected = await reviewPicture("demo", ["s01", "s02"], pictures, { decision: "reject", by: "Owner" });
    expect(rejected.shots.filter((shot) => shot.id !== "s03").every((shot) => shot.imageApproval.status === "rejected")).toBe(true);
    expect(rejected.shots.find((shot) => shot.id === "s03")!.imageApproval.status).not.toBe("rejected");
  });

  it("refuses a shot list that is not exactly one picture", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
    ] }));
    await expect(generatePicture("demo", {
      shotIds: ["s01"], revision: "rev-a", pictures: [frame()],
      produce: async () => { throw new Error("must not run"); },
    })).rejects.toThrow(/not one picture/);
    expect((await readProject("demo")).shots.every((shot) => shot.startImage === null)).toBe(true);
  });

  it("leaves the project unchanged when the file copy or the project save fails", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
    ] }));
    await expect(generatePicture("demo", {
      shotIds: ["s01", "s02"], revision: "rev-a", pictures: [frame()],
      produce: async () => { throw new Error("could not copy the still"); },
    })).rejects.toThrow(/could not copy/);
    expect((await readProject("demo")).shots.every((shot) => shot.startImage === null)).toBe(true);
    await expect(generatePicture("demo", {
      shotIds: ["s01", "s02"], revision: "rev-a", pictures: [frame()],
      produce: async () => ({ file: "shots/one.png", sha256: "abc" }),
      save: async () => { throw new Error("disk full"); },
    })).rejects.toThrow(/disk full/);
    expect((await readProject("demo")).shots.every((shot) => shot.startImage === null)).toBe(true);
    await expect(generatePicture("demo", {
      shotIds: ["s01", "s02"], revision: "rev-b",
      pictures: [frame({ object: "A card reading “Vitamin C?”", objectNeed: "create" })],
      render: async (args) => { await writeFile(args.at(-1)!, png()); },
      save: async () => { throw new Error("disk full"); },
    })).rejects.toThrow(/disk full/);
    expect((await readProject("demo")).shots.every((shot) => shot.startImage === null)).toBe(true);
  });

  it("does not let a second picture overwrite the first, and refuses a revision that changed during preparation", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s03", order: 2, durationS: 2, technique: "still-motion" },
    ] }));
    let started = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const first = generatePicture("demo", {
      shotIds: ["s01"], revision: "rev-a", pictures: [frame({ shotIds: ["s01"] })],
      produce: async () => { started += 1; await gate; return { file: "shots/a.png", sha256: "aaa" }; },
    });
    for (let attempt = 0; attempt < 20 && started === 0; attempt += 1) await new Promise((resolve) => setTimeout(resolve, 0));
    const second = generatePicture("demo", {
      shotIds: ["s03"], revision: "rev-a", pictures: [frame({ beatId: "b2", shotIds: ["s03"] })],
      produce: async () => { started += 1; return { file: "shots/b.png", sha256: "bbb" }; },
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(started).toBe(1);
    release();
    await Promise.all([first, second]);
    const saved = await readProject("demo");
    expect(saved.shots.find((shot) => shot.id === "s01")!.startImage?.file).toBe("shots/a.png");
    expect(saved.shots.find((shot) => shot.id === "s03")!.startImage?.file).toBe("shots/b.png");

    await createProject(plan({ id: "demo-race", shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }] }));
    await expect(generatePicture("demo-race", {
      shotIds: ["s01"], revision: "rev-a", pictures: [frame({ shotIds: ["s01"] })],
      produce: async () => {
        await writeJsonAtomic(projectFile("demo-race", "platforms/youtube-shorts/visual-plan.v1.json"), {
          schema: "studio.youtubeShortsVisual.v1",
          status: "pending_review",
          revision: "rev-other",
          parentBriefRevision: "brief",
          selectedHeadline: "Title",
          parentScriptSha256: "script",
          parentTimelineSha256: "timeline",
          instructionSha256: "instruction",
          representation: "One picture is one still, even when shotIds lists several cuts.",
          proposal: { pictures: [{ ...frame({ shotIds: ["s01"] }), needsCompanyReference: false }] },
          updatedAt: "2026-12-18T00:00:00.000Z",
        });
        return { file: "shots/late.png", sha256: "ccc" };
      },
    })).rejects.toThrow(/visual direction changed/);
    expect((await readProject("demo-race")).shots[0]!.startImage).toBeNull();
  });

  it("refuses a per-shot still change on an accepted picture and still allows a dry run", async () => {
    const picture = { ...frame(), needsCompanyReference: false };
    const note = pictureNote(picture);
    await createProject(plan({
      script: { lines: [{ id: "l1", narration: "Hello." }], source: "youtube-shorts" },
      shots: [
        { id: "s01", order: 1, durationS: 2, technique: "still-motion", beat: "b1", notes: note },
        { id: "s02", order: 2, durationS: 2, technique: "still-motion", beat: "b1", notes: note },
      ],
    }));
    const project = await readProject("demo");
    const prepared = shotWithStillRecipe(project, project.shots[0]!);
    await writeProject({
      ...project,
      visualDirection: { approval: decide({ decision: "approve", by: "Owner", pins: { "visual.revision": "rev-a" }, at: "2026-12-18T00:00:00.000Z" }) },
      shots: project.shots.map((shot) => shot.id === "s01" ? prepared : shot),
    });
    await writeJsonAtomic(projectFile("demo", "platforms/youtube-shorts/visual-plan.v1.json"), {
      schema: "studio.youtubeShortsVisual.v1",
      status: "pending_review",
      revision: "rev-a",
      parentBriefRevision: "brief",
      selectedHeadline: "Title",
      parentScriptSha256: "script",
      parentTimelineSha256: "timeline",
      instructionSha256: "instruction",
      representation: "One picture is one still, even when shotIds lists several cuts.",
      proposal: { pictures: [{ ...picture, needsCompanyReference: false }] },
      updatedAt: "2026-12-18T00:00:00.000Z",
    });
    const before = JSON.stringify((await readProject("demo")).shots);
    const dry = await generateShot("demo", "s01", { step: "keyframe", dryRun: true }) as { recipe: { id: string } };
    expect(dry.recipe.id).toBe("z-image-turbo-portrait");
    await expect(generateShot("demo", "s01", { step: "keyframe" })).rejects.toThrow(/accepted picture/);
    await expect(reviewShot("demo", "s01", { decision: "approve", by: "Owner", target: "image" })).rejects.toThrow(/accepted picture/);
    await expect(replaceShotImage("demo", "s01", { kind: "upload", bytes: png(), name: "plate.png" })).rejects.toThrow(/accepted picture/);
    await expect(chooseCandidate("demo", "s01", "cand-1", "Owner")).rejects.toThrow(/accepted picture/);
    await expect(attachToShot("demo", "s01", { field: "startImage", ref: { kind: "file", file: "shots/one.png" } })).rejects.toThrow(/accepted picture/);
    const pasted = await importDirectorDoc("demo", parseDirector("PROJECT\nID: demo\n\nSHOT 1: s01\nTECHNIQUE: still-motion\nDURATION: 2\nSTART IMAGE: file shots/split.png\nIMAGE PROMPT\nA jar.\n"));
    expect(pasted.ok).toBe(false);
    expect(pasted.doc.errors.join(" ")).toMatch(/accepted picture/);
    const planResult = await storyboardPlan(await readProject("demo"));
    expect(planResult.generate).toEqual([]);
    expect(planResult.skipped.map((row) => row.why).join(" ")).toMatch(/accepted picture/);
    expect(JSON.stringify((await readProject("demo")).shots)).toBe(before);
  });

  it("does not write a per-shot text card onto an accepted picture", async () => {
    const picture = { ...frame({ shotIds: ["s01"] }), needsCompanyReference: false };
    await createProject(plan({
      script: { lines: [{ id: "l1", narration: "Hello." }], source: "youtube-shorts" },
      shots: [{ id: "s01", order: 1, durationS: 2, technique: "graphic", beat: "b1", notes: pictureNote(picture), onScreenText: "Vitamin C?" }],
    }));
    const project = await readProject("demo");
    await writeProject({
      ...project,
      visualDirection: { approval: decide({ decision: "approve", by: "Owner", pins: { "visual.revision": "rev-a" }, at: "2026-12-18T00:00:00.000Z" }) },
    });
    await writeJsonAtomic(projectFile("demo", "platforms/youtube-shorts/visual-plan.v1.json"), {
      schema: "studio.youtubeShortsVisual.v1",
      status: "pending_review",
      revision: "rev-a",
      parentBriefRevision: "brief",
      selectedHeadline: "Title",
      parentScriptSha256: "script",
      parentTimelineSha256: "timeline",
      instructionSha256: "instruction",
      representation: "One picture is one still, even when shotIds lists several cuts.",
      proposal: { pictures: [picture] },
      updatedAt: "2026-12-18T00:00:00.000Z",
    });
    const result = await makeTextCards("demo", { render: async () => { throw new Error("must not render"); } });
    expect(result.made).toEqual([]);
    expect(result.skipped.join(" ")).toMatch(/accepted picture/);
    expect((await readProject("demo")).shots[0]!.startImage).toBeNull();
  });

  it("refuses two people, perspective lettering, and a required reference with no slot", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion", notes: "A glass jar on a bench." }] }));
    await expect(generatePicture("demo", {
      shotIds: ["s01"], revision: "rev-a",
      pictures: [frame({ shotIds: ["s01"], person: "The research chemist and the visiting colleague", personNeed: "create" })],
    })).rejects.toThrow(/keeps one person/);
    expect((await readProject("demo")).shots[0]!.startImage).toBeNull();
    await expect(generatePicture("demo", {
      shotIds: ["s01"], revision: "rev-a",
      pictures: [frame({ shotIds: ["s01"], framing: "Angled side view", object: "A jar reading “Godnose?”", objectNeed: "create" })],
    })).rejects.toThrow(/No supported studio workflow/);
    const project = await readProject("demo");
    project.shots[0]!.lock.props = ["jar"];
    await writeProject(project);
    await expect(generatePicture("demo", {
      shotIds: ["s01"], revision: "rev-a",
      pictures: [frame({ shotIds: ["s01"], object: "A glass jar", objectNeed: "create" })],
      offers: async () => ({ kind: "prop", approved: [], awaiting: [], held: [], rejected: [], missing: true, note: "" }),
      createMissing: true,
    })).rejects.toThrow(/cannot take prop jar/);
    expect((await readProject("demo")).shots[0]!.startImage).toBeNull();
  });

  it("draws flat lettering from output-frame fractions and leaves the quoted word out of the image prompt", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion", notes: "A glass jar labeled “Godnose?” on the bench." }] }));
    const project = await readProject("demo");
    const box = { xFrac: 0.2, yFrac: 0.7, wFrac: 0.4, hFrac: 0.08 };
    let drawn = "";
    await generatePicture("demo", {
      shotIds: ["s01"], revision: "rev-a",
      pictures: [frame({ shotIds: ["s01"], object: "A glass jar labeled “Godnose?”", objectNeed: "create" })],
      offers: async () => ({ kind: "prop", approved: [], awaiting: [], held: [], rejected: [], missing: true, note: "" }),
      createMissing: true,
      labelBox: box,
      render: async (args) => {
        drawn = args.join(" ");
        await writeFile(args[args.length - 1]!, png());
      },
    });
    const saved = await readProject("demo");
    expect(saved.shots[0]!.imagePrompt).not.toMatch(/Godnose/);
    expect(drawn).toContain(String(Math.round(project.format.width * box.xFrac)));
    expect(drawn).toContain(String(Math.round(project.format.height * box.yFrac)));
    expect(drawn).toContain("Godnose?");
    expect(saved.shots[0]!.startImage?.file).toMatch(/^stills\/s01-/);
  });

  it("names the kept scene when the picture save fails", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }] }));
    await expect(generatePicture("demo", {
      shotIds: ["s01"], revision: "rev-a", pictures: [frame({ shotIds: ["s01"] })],
      produce: async () => ({ file: "stills/orphan.png", sha256: "abc", sceneId: "demo-s01" }),
      save: async () => { throw new Error("disk full"); },
    })).rejects.toThrow(/Scene demo-s01 was kept/);
    expect((await readProject("demo")).shots[0]!.startImage).toBeNull();
  });

  it("adopts a recovered still without approving it or removing an approved picture", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
    ] }));
    const approved = await readProject("demo");
    await writeProject({
      ...approved,
      shots: approved.shots.map((shot) => shot.id === "s02" ? {
        ...shot,
        startImage: { kind: "file" as const, id: null, file: "stills/kept.png", sha256: "keep", version: 1, note: "visual:rev-a" },
        imageApproval: decide({ decision: "approve", by: "Owner", pins: { "shot.image": "keep" }, at: "2026-12-18T00:00:00.000Z" }),
      } : shot),
    });
    const file = "stills/recovered.png";
    const bytes = png(720, 1280, "recover");
    await mkdir(path.dirname(projectFile("demo", file)), { recursive: true });
    await writeFile(projectFile("demo", file), bytes);
    await writeJsonAtomic(projectFile("demo", "platforms/youtube-shorts/recoverable-still.json"), {
      sceneId: "demo-s01", shotIds: ["s01"], revision: "rev-a", file, sha256: sha256(bytes),
    });
    const saved = await adoptRecoveredStill("demo", [frame({ shotIds: ["s01"] })]);
    expect(saved.shots[0]?.startImage?.file).toBe(file);
    expect(saved.shots[0]?.imageApproval.status).toBe("pending_review");
    expect(saved.shots[1]?.startImage?.file).toBe("stills/kept.png");
    expect(saved.shots[1]?.imageApproval.status).toBe("approved");
  });

  it("puts an approved laboratory plate on the Qwen canvas and the jar file in a reference slot", async () => {
    const plateDir = path.join(locationDir("lab"), "cinematic");
    await mkdir(plateDir, { recursive: true });
    const plate = png(64, 64, "lab-plate");
    const jar = png(48, 48, "glass-jar");
    await writeFile(path.join(locationDir("lab"), "location.json"), JSON.stringify({ id: "lab", displayName: "Laboratory bench", layoutNote: "A bench.", lighting: "Even." }));
    await writeFile(path.join(plateDir, "lab_master_wide_v1.png"), plate);
    await writeFile(path.join(plateDir, "lab_master_wide_v1.json"), JSON.stringify({ approval: { status: "approved", by: "Owner", at: "2026-12-18T00:00:00.000Z", notes: "" } }));
    await createProject(plan({
      locations: [{ locationId: "lab", why: "The bench" }],
      continuity: { wardrobe: "", wardrobes: [], props: [{ id: "glass-jar", name: "Glass jar", note: "", purpose: "", generic: true, sheetFile: "refs/jar.png", origin: "generated" }], castSheets: {} },
      shots: [{
        id: "s01", order: 1, durationS: 2, technique: "still-motion", recipe: null, imagePrompt: "",
        lock: { actor: false, setId: "lab", props: ["glass-jar"], wardrobe: null, visualRevision: "rev-a" },
      }],
    }));
    await mkdir(path.join(projectDir("demo"), "refs"), { recursive: true });
    await writeFile(path.join(projectDir("demo"), "refs", "jar.png"), jar);
    uploadedBytes.length = 0;
    lastWorkflow = "";
    const box = { xFrac: 0.2, yFrac: 0.7, wFrac: 0.4, hFrac: 0.08 };
    await generatePicture("demo", {
      shotIds: ["s01"],
      revision: "rev-a",
      pictures: [frame({ shotIds: ["s01"], place: "A laboratory bench", placeNeed: "create", object: "A glass jar labeled “Godnose?”", objectNeed: "create" })],
      labelBox: box,
      render: async (args) => { await writeFile(args[args.length - 1]!, png()); },
    });
    const saved = await readProject("demo");
    expect(saved.shots[0]?.recipe?.id).toBe("qwen-image-edit-2511-multiref");
    expect(uploadedBytes.map((item) => item.hash)).toEqual(expect.arrayContaining([sha256(plate), sha256(jar)]));
    const plateUpload = uploadedBytes.find((item) => item.hash === sha256(plate));
    const jarUpload = uploadedBytes.find((item) => item.hash === sha256(jar));
    expect(plateUpload?.name).toMatch(/_image_/);
    expect(plateUpload?.name).not.toMatch(/_image2_/);
    expect(jarUpload?.name).toMatch(/_image2_/);
    expect(lastWorkflow).toContain(`studio/projects/${plateUpload?.name}`);
    expect(lastWorkflow).toContain(`studio/projects/${jarUpload?.name}`);
    expect(saved.shots[0]?.imagePrompt).not.toMatch(/Godnose/);
  });
});
