import { describe, expect, it, vi } from "vitest";
import { buildFfmpegArgs } from "@/lib/editor/ffmpeg";
import type { Edl } from "@/lib/editor/edl";
import { png, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { createScene, replaceSceneImage } from "@/lib/scenes/register";
import { readScene } from "@/lib/scenes/store";
import { sha256 } from "@/lib/media/hash";
import { candidateInUse, chooseCandidate, patchShot } from "./edit-shot";
import { createProject, readProject, writeProject } from "./store";
import type { Take } from "./schema";

vi.mock("@/lib/comfy/client", () => ({}));

const gen = (seed: number) => ({ modelId: "z-image-turbo", recipeId: "z-image-turbo-portrait", recipeVersion: "1", recipeFingerprint: "f", workflowFile: null, prompt: `p${seed}`, negative: "", seed, settings: {}, identityMethod: "" });
const cand = (n: number, bytes: Buffer, seed: number): Take => ({ takeId: `cand-${n}`, kind: "scene", id: "demo-s2", file: `scene_v${n}.png`, sha256: sha256(bytes), version: n, note: `prompt ${n}`, recipeId: "z-image-turbo-portrait", recipeFingerprint: "f", promptId: `pid${n}`, seed, experimental: false, sourceHash: null, at: "t" });

describe("per-shot storyboard edits", () => {
  useTempLibrary();

  it("patches one shot's prompt, camera and recipe; unknown fields and recipes are refused", async () => {
    await createProject(plan());
    const p = await patchShot("demo", "s2", { imagePrompt: "a sunny window", camera: { size: "medium", angle: "eye level", move: "pan left to right" }, recipe: { id: "z-image-turbo-portrait", inputs: { seed: 7 } } });
    const s2 = p.shots.find((s) => s.id === "s2")!;
    expect([s2.imagePrompt, s2.camera.move, s2.recipe?.inputs.seed]).toEqual(["a sunny window", "pan left to right", 7]);
    expect(p.shots.find((s) => s.id === "s1")!.imagePrompt).toBe("");
    await expect(patchShot("demo", "s2", { candidates: [] })).rejects.toThrow();
    await expect(patchShot("demo", "s2", { recipe: { id: "no-such-recipe", inputs: {} } })).rejects.toThrow();
  });

  it("switching Z-Image to Qwen keeps seed and drops size; an unrelated leftover is refused", async () => {
    await createProject(plan());
    const z = await patchShot("demo", "s2", { recipe: { id: "z-image-turbo-portrait", inputs: { seed: 7, width: 1088, height: 1920 } } });
    expect(z.shots.find((s) => s.id === "s2")!.recipe?.inputs).toEqual({ seed: 7, width: 1088, height: 1920 });
    const q = await patchShot("demo", "s2", { recipe: { id: "qwen-image-edit-2511-reference", inputs: { seed: 7, width: 1088, height: 1920 } } });
    expect(q.shots.find((s) => s.id === "s2")!.recipe).toEqual({ id: "qwen-image-edit-2511-reference", inputs: { seed: 7 } });
    const back = await patchShot("demo", "s2", { recipe: { id: "z-image-turbo-portrait", inputs: { seed: 7, image: { $file: "master.png" } } } });
    expect(back.shots.find((s) => s.id === "s2")!.recipe?.inputs).toEqual({ seed: 7, width: 1088, height: 1920 });
    await expect(patchShot("demo", "s2", { recipe: { id: "qwen-image-edit-2511-reference", inputs: { seed: 7, cfg: 4 } } })).rejects.toThrow(/does not take cfg/);
  });

  it("'use this one' restores an older version as the next scene version (all versions kept, approval pending)", async () => {
    await createProject(plan());
    const a = png(64, 64, "v1"), b = png(64, 64, "v2");
    await createScene({ id: "demo-s2", kind: "broll", displayName: "s2", description: "", actorId: null, projectId: "demo", generation: gen(1), dialogue: null, experimental: false }, { bytes: a, name: "a.png" });
    await replaceSceneImage("demo-s2", { bytes: b, name: "b.png" }, gen(2));
    const p = await readProject("demo");
    await writeProject({ ...p, shots: p.shots.map((s) => (s.id === "s2" ? { ...s, candidates: [cand(1, a, 1), cand(2, b, 2)], startImage: { kind: "scene", id: "demo-s2", file: null, sha256: null, version: null, note: "" } } : s)) });
    let s2 = (await readProject("demo")).shots.find((s) => s.id === "s2")!;
    expect(s2.candidates.map((c) => candidateInUse(s2, c, sha256(b)))).toEqual([false, true]);
    await chooseCandidate("demo", "s2", "cand-1", "Owner");
    const scene = await readScene("demo-s2");
    expect([scene.version, scene.image.sha256, scene.approval.status, scene.generation.seed, scene.generation.prompt]).toEqual([3, sha256(a), "pending_review", 1, "prompt 1"]);
    s2 = (await readProject("demo")).shots.find((s) => s.id === "s2")!;
    expect(s2.candidates.map((c) => candidateInUse(s2, c, scene.image.sha256))).toEqual([true, false]);
    await chooseCandidate("demo", "s2", "cand-1", "Owner");
    expect((await readScene("demo-s2")).version).toBe(3);
  });

  it("still + camera move: a pan interpolates the zoompan focus", async () => {
    const { edit } = await createProject(plan());
    const edl: Edl = { fps: 30, width: 1080, height: 1920, totalFrames: 60, totalS: 2, checks: [], pins: {}, cuts: [{ index: 0, shotId: "s2", technique: "still-motion", path: "a.png", sha256: "x", isImage: true, inS: 0, startFrame: 0, frames: 60, zoom: [1.1, 1.1], focus: [0.3, 0.5], focusTo: [0.7, 0.5], text: "" }], audio: [] } as Edl;
    const fc = buildFfmpegArgs(edl, edit, null, "o.mp4").join(" ");
    expect(fc).toContain("(0.3+(0.4)*on/59)*iw");
    expect(fc).toContain("min(ih-ih/zoom\\,0.5*ih");
  });
});
