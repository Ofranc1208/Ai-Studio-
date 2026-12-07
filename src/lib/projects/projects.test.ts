import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { seedActor, seedScene, seedVoice, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan, seedApprovedPlate } from "@/lib/testing/project-fixture";
import { png } from "@/lib/testing/library-fixture";
import { attachToShot } from "./attach";
import { generateShot } from "./generate";
import { resolveShotMedia } from "./refs";
import { reviewShot, selectShotTake } from "./review";
import { effectiveCuts, projectIssues } from "./shots";
import { createProject, projectDir, projectFile, readProject, writeProject } from "./store";

vi.mock("@/lib/comfy/client", () => ({})); // dry runs must never reach ComfyUI

type Graph = Record<string, { class_type: string; inputs: Record<string, unknown> }>;

describe("project document", () => {
  useTempLibrary();

  it("creates, reads and never overwrites; derives one cut per shot in order", async () => {
    const p = await createProject(plan());
    expect(p.schema).toBe("studio.project.v1");
    expect((await readProject("demo")).shots.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(effectiveCuts(p).map((c) => [c.shotId, c.durationS])).toEqual([["s1", 4], ["s2", 4]]);
    await expect(createProject(plan())).rejects.toThrow(/already exists/);
  });

  it("refuses structural errors and warns on pacing, duration and unknown lines", async () => {
    await expect(createProject(plan({ shots: [{ id: "s1", order: 1, durationS: 2, technique: "graphic" }, { id: "s1", order: 2, durationS: 2, technique: "graphic" }] }))).rejects.toThrow(/duplicate shot id s1/);
    const p = await createProject(plan({ edit: { cuts: [{ shotId: "s1", durationS: 3.5, zoom: [1, 1.4] }] } }));
    const { warnings } = projectIssues(p);
    expect(warnings.join("\n")).toMatch(/pacing limit is 3s/);
    expect(warnings.join("\n")).toMatch(/target is 8s/);
    expect(warnings.join("\n")).toMatch(/exceeds 1.15/);
    await expect(writeProject({ ...p, edit: { ...p.edit, cuts: [{ shotId: "nope", inS: 0, durationS: 1, zoom: [1, 1], focus: [0.5, 0.5], focusTo: null, text: "" }] } })).rejects.toThrow(/unknown shot nope/);
  });
});

describe("shot generation (dry run, no GPU)", () => {
  useTempLibrary();

  it("keyframe: an actor shot on a non-Qwen recipe (face-locked inpaint) is routed to Qwen-Image-Edit-2511 with the actor portrait as image 1", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "talking", refs: { characterId: "a1" }, imagePrompt: "medium shot at a table",
        recipe: { id: "z-image-turbo-facelock-inpaint", inputs: { denoise: 0.8, seed: 1101, image: { $file: "refs/comp.png" }, mask: { $file: "refs/mask.png" } } } }],
    }));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as { graph: Graph; seed: number; sceneId: string; recipe: { id: string }; route: { rerouted: boolean; portraitActorId: string } };
    expect(r.recipe.id).toMatch(/^qwen-image-edit-2511-/);
    expect(r.route).toMatchObject({ rerouted: true, portraitActorId: "a1" });
    expect(r.seed).toBe(1101);
    expect(r.sceneId).toBe("demo-s1");
    expect(String(r.graph["1"]!.inputs.image)).toMatch(/^dry-run\/actor-master:a1\//);
    expect(String(r.graph["8"]!.inputs.prompt)).toMatch(/^medium shot at a table\n\nImage 1 is the approved portrait/);
    expect(JSON.stringify(r.graph)).not.toContain("refs/mask.png");
  });

  it("PH1-003: the Qwen keyframe negative goes through the graph's own negative encoder (node 9); MUST NOT APPEAR is in the negative, not the positive", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "broll-i2v", refs: { characterId: "a1" }, imagePrompt: "she sleeps", negativePrompt: "blurry", continuity: { mustNotAppear: ["glasses"] },
        recipe: { id: "qwen-image-edit-2511-reference", inputs: { image: { $file: "refs/a1.png" } } } }],
    }));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as { graph: Graph; negative: string; negativeUse: string; record: { capabilities: { negative: string; cfg: number } } };
    expect(r.negative).toMatch(/^blurry, glasses, /);
    expect(r.graph["9"]!.inputs.prompt).toBe(r.negative);
    expect(r.negativeUse).toBe("applied");
    expect(r.record.capabilities).toMatchObject({ negative: "applied", cfg: 4 });
    expect(String(r.graph["8"]!.inputs.prompt)).not.toMatch(/Must not appear/);
    // the graph is otherwise the approved one: the same node classes and links
    const { loadRecipe } = await import("@/lib/recipes/load");
    const base = loadRecipe("qwen-image-edit-2511-reference").workflow;
    expect(Object.keys(r.graph).sort()).toEqual(Object.keys(base).sort());
    for (const [id, n] of Object.entries(base)) expect(r.graph[id]!.class_type).toBe(n.class_type);
  });

  it("keyframe: a prop the shot names, with a reference photo, goes in as image 2 of the person recipe (image 3 repeats the master), and the prompt says so", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({
      continuity: { wardrobe: "", props: [{ id: "pill", name: "Multivitamin pill", note: "white oblong tablet", sheetFile: "refs/pill.png" }], castSheets: {} },
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "broll-i2v", refs: { characterId: "a1" }, imagePrompt: "she holds the tablet", lock: { props: ["pill"] },
        recipe: { id: "qwen-image-edit-2511-reference", inputs: { image: { $file: "refs/a1.png" } } } }],
    }));
    await mkdir(path.join(projectDir("demo"), "refs"), { recursive: true });
    await writeFile(path.join(projectDir("demo"), "refs", "pill.png"), png(64, 64, "pill"));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as { graph: Graph; recipe: { id: string }; references: Array<{ key: string; source: string; id: string }> };
    expect(r.recipe.id).toBe("qwen-image-edit-2511-multiref");
    expect(r.graph["16"]!.inputs.image).toBe("dry-run/prop:pill/pill.png");
    expect(r.references.map((x) => `${x.key} ${x.source}`)).toEqual(["image actor-master", "image2 prop", "image3 repeat"]);
    expect(r.graph["18"]!.inputs.image).toBe(r.graph["1"]!.inputs.image);
    expect(String(r.graph["8"]!.inputs.prompt)).toContain("Image 2 shows the exact Multivitamin pill for its shape and colour only");
  });

  it("D2/D3 keyframe: a cast shot that names no props gets no prop photo and no prop text (s05 got the pill macro photo as image 3)", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({
      continuity: { wardrobe: "", props: [{ id: "pill", name: "Multivitamin pill", note: "white oblong tablet", sheetFile: "refs/pill.png" }], castSheets: {} },
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "broll-i2v", refs: { characterId: "a1" }, imagePrompt: "Hannah at her office desk, typing",
        recipe: { id: "qwen-image-edit-2511-reference", inputs: { image: { $file: "refs/a1.png" } } } }],
    }));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as { graph: Graph; recipe: { id: string }; references: Array<{ source: string }> };
    expect(r.recipe.id).toBe("qwen-image-edit-2511-reference");
    expect(r.references.map((x) => x.source)).toEqual(["actor-master"]);
    expect(JSON.stringify(r.graph)).not.toMatch(/pill/i);
  });

  it("D6 keyframe: a product insert without CHARACTER stays on its own recipe in a project with a cast (no portrait, no reroute)", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({
      cast: [{ actorId: "a1", voiceId: null }],
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "still-motion", imagePrompt: "macro of one tablet on oak", recipe: { id: "z-image-turbo-portrait", inputs: { width: 1088, height: 1920 } } }],
    }));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as { graph: Graph; recipe: { id: string }; route: { rerouted: boolean; identityActorId: string | null } };
    expect(r.recipe.id).toBe("z-image-turbo-portrait");
    expect(r.route).toMatchObject({ rerouted: false, identityActorId: null });
    expect(JSON.stringify(r.graph)).not.toContain("actor:a1");
  });

  it("keyframe: an actor-free shot keeps its own recipe and project files become upload placeholders", async () => {
    await createProject(plan({
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "still-motion", imagePrompt: "amber bottles on a shelf", lock: { actor: false },
        recipe: { id: "z-image-turbo-facelock-inpaint", inputs: { denoise: 0.8, seed: 1101, image: { $file: "refs/comp.png" }, mask: { $file: "refs/mask.png" } } } }],
    }));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as { graph: Graph; seed: number };
    expect(r.graph["3"]!.inputs).toMatchObject({ seed: 1101, denoise: 0.8, steps: 8 });
    expect(r.graph["1"]!.inputs.image).toBe("dry-run/recipe-input:image/comp.png");
    expect(r.graph["2"]!.inputs.image).toBe("dry-run/refs/mask.png");
  });

  it("keyframe: refuses inputs the recipe does not allow-list", async () => {
    await createProject(plan({ shots: [{ id: "s1", order: 1, durationS: 3, technique: "still-motion", recipe: { id: "z-image-turbo-portrait", inputs: { steps: 30 } } }] }));
    await expect(generateShot("demo", "s1", { step: "keyframe", dryRun: true })).rejects.toThrow(/does not take steps/);
  });

  it("b-roll clip: refuses an unapproved start image unless experimental; plans the LTX graph with a silent track", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("plate", "a1");
    await createProject(plan({ shots: [{ id: "s1", order: 1, durationS: 4, technique: "broll-i2v", motionPrompt: "slow push", startImage: { kind: "scene", id: "plate" } }] }));
    await expect(generateShot("demo", "s1", { step: "clip", dryRun: true })).rejects.toThrow(/refused: unapproved inputs/);
    const r = (await generateShot("demo", "s1", { step: "clip", dryRun: true, experimental: true, seed: 7, recipeId: "ltx-2.5-a2v-two-stage" })) as { graph: Graph; expected: { frames: number }; experimental: boolean };
    expect(r.experimental).toBe(true);
    expect(r.expected.frames).toBe(97);
    expect(r.graph["2"]!.inputs.audio).toBe("dry-run/silence.wav");
    expect(r.graph["9"]!.inputs.text).toBe("slow push");
  });

  it("b-roll recipe choice: native I2V has no audio input, one frame count feeds video and audio latents; unknown ids are refused", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("plate", "a1");
    await createProject(plan({ shots: [{ id: "s1", order: 1, durationS: 4, technique: "broll-i2v", motionPrompt: "no hands, still plate", startImage: { kind: "scene", id: "plate" } }, { id: "s2", order: 2, durationS: 4, technique: "broll-i2v", motionRecipeId: "ltx-2.5-i2v", startImage: { kind: "scene", id: "plate" } }] }));
    const r = (await generateShot("demo", "s1", { step: "clip", dryRun: true, experimental: true, seed: 7, recipeId: "ltx-2.5-i2v" })) as { recipe: { id: string }; graph: Graph; expected: { frames: number; width: number } };
    expect(r.recipe.id).toBe("ltx-2.5-i2v");
    expect(Object.values(r.graph).some((n) => n.class_type === "LoadAudio")).toBe(false);
    expect(r.graph["50"]!.inputs.value).toBe(97);
    expect(r.graph["12"]!.inputs).toMatchObject({ width: 544, height: 960, length: ["50", 0] });
    expect(r.graph["14"]!.inputs.frames_number).toEqual(["50", 0]);
    expect(r.graph["9"]!.inputs.text).toBe("no hands, still plate");
    expect(r.graph["21"]!.inputs.noise_seed).toBe(7);
    expect(r.graph["39"]!.inputs.noise_seed).toBe(7);
    expect(r.expected).toMatchObject({ frames: 97, width: 1088 });
    const viaShot = (await generateShot("demo", "s2", { step: "clip", dryRun: true, experimental: true })) as { recipe: { id: string } };
    expect(viaShot.recipe.id).toBe("ltx-2.5-i2v");
    await expect(generateShot("demo", "s1", { step: "clip", dryRun: true, experimental: true, recipeId: "nope" })).rejects.toThrow(/Unknown B-roll recipe/);
  });

  it("talking clip: delegates to the talking-clip planner with the shot's scene and voice take", async () => {
    await seedActor("a1", { approve: true });
    await seedScene("still", "a1", { approve: true });
    const { file } = await seedVoice("v1", { approve: true });
    await createProject(plan({ shots: [{ id: "s1", order: 1, durationS: 2, technique: "talking", refs: { characterId: "a1" }, startImage: { kind: "scene", id: "still" }, audio: { kind: "voiceTake", id: "v1", file } }] }));
    const r = (await generateShot("demo", "s1", { step: "clip", dryRun: true, seed: 5 })) as { recipe: { id: string }; conditioning: { source: string }; unapprovedInputs: string[] };
    expect(r.recipe.id).toBe("ltx-2.5-a2v-two-stage");
    expect(r.conditioning.source).toBe("scene");
    expect(r.unapprovedInputs).toEqual([]);
  });

  it("talking clip: an approved project-file start image is the conditioning still, not the actor portrait", async () => {
    await seedActor("a1", { approve: true });
    const { file } = await seedVoice("v1", { approve: true });
    await createProject(plan({ shots: [{ id: "s1", order: 1, durationS: 2, technique: "talking", refs: { characterId: "a1" }, audio: { kind: "voiceTake", id: "v1", file } }] }));
    await mkdir(path.join(projectDir("demo"), "stills"), { recursive: true });
    await writeFile(projectFile("demo", "stills/a.png"), png(64, 64, "talk-still"));
    const p = await readProject("demo");
    await writeProject({
      ...p,
      shots: p.shots.map((s) => (s.id === "s1" ? { ...s, startImage: { kind: "file" as const, id: null, file: "stills/a.png", sha256: null, version: null, note: "" } } : s)),
    });
    const dropped = (await generateShot("demo", "s1", { step: "clip", dryRun: true, experimental: true, seed: 5 })) as { conditioning: { source: string; file: string } };
    expect(dropped.conditioning).toMatchObject({ source: "startImage", file: "a.png" });
  });
});

describe("shot review", () => {
  useTempLibrary();

  it("approves a project-file take pinned to its hash; a changed file or a new selection invalidates it", async () => {
    await createProject(plan());
    const dir = path.join(projectDir("demo"), "shots", "s1");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "take-1.mp4"), "a");
    await writeFile(path.join(dir, "take-2.mp4"), "b");
    const p = await readProject("demo");
    const takes = ["take-1", "take-2"].map((t) => ({ takeId: t, kind: "file" as const, id: null, file: `shots/s1/${t}.mp4`, sha256: null, version: null, note: "", recipeId: null, recipeFingerprint: null, promptId: null, seed: null, experimental: false, sourceHash: null, at: "t" }));
    await writeProject({ ...p, shots: p.shots.map((s) => (s.id === "s1" ? { ...s, takes, selectedTakeId: "take-1" } : s)) });
    const approved = await reviewShot("demo", "s1", { decision: "approve", by: "Owner" });
    const shot = () => approved.shots.find((s) => s.id === "s1")!;
    expect((await resolveShotMedia(approved, shot())).checks.every((c) => c.ok)).toBe(true);
    await writeFile(path.join(dir, "take-1.mp4"), "changed");
    expect((await resolveShotMedia(approved, shot())).checks.some((c) => !c.ok)).toBe(true);
    const switched = await selectShotTake("demo", "s1", "take-2");
    expect(switched.shots.find((s) => s.id === "s1")!.approval.status).toBe("pending_review");
  });

  it("library media is reviewed on its own page", async () => {
    await createProject(plan({ shots: [{ id: "s2", order: 1, durationS: 4, technique: "still-motion", startImage: { kind: "scene", id: "x" } }] }));
    await expect(reviewShot("demo", "s2", { decision: "approve", by: "Owner" })).rejects.toThrow(/review it on its own page/);
  });

  it("attaches library assets to a shot only when they resolve; a file take is pinned and selected", async () => {
    await createProject(plan());
    await expect(attachToShot("demo", "s1", { field: "character", id: "nobody" })).rejects.toThrow();
    await seedApprovedPlate("plate", png(36, 64, "plate"));
    let p = await attachToShot("demo", "s2", { field: "startImage", ref: { kind: "scene", id: "plate" } });
    expect(p.shots.find((s) => s.id === "s2")?.startImage).toMatchObject({ kind: "scene", id: "plate" });
    await expect(attachToShot("demo", "s1", { field: "take", ref: { kind: "file", file: "shots/s1/none.mp4" } })).rejects.toThrow(/missing/);
    await mkdir(path.join(projectDir("demo"), "shots", "s1"), { recursive: true });
    await writeFile(path.join(projectDir("demo"), "shots", "s1", "imported.mp4"), "video");
    p = await attachToShot("demo", "s1", { field: "take", ref: { kind: "file", file: "shots/s1/imported.mp4" } });
    const s1 = p.shots.find((s) => s.id === "s1")!;
    expect(s1.selectedTakeId).toBe("take-1");
    expect(s1.takes[0]?.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(s1.approval.status).toBe("pending_review");
    await expect(attachToShot("demo", "s1", { field: "audio", ref: { kind: "scene", id: "plate" } })).rejects.toThrow(/voice take/);
  });
});
