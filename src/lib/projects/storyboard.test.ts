import { mkdir, writeFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { importDirector } from "@/lib/director/apply";
import { findShot } from "@/lib/projects/shots";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { png, useTempLibrary } from "@/lib/testing/library-fixture";
import { reviewShot } from "./review";
import { startStoryboard, storyboardJob, storyboardPlan, storyboardSettled } from "./storyboard";

const PASTE = `PROJECT
ID: sb-test
TITLE: SB test
DURATION: 6

SHOT 1: s01-talk
TECHNIQUE: talking
DURATION: 2
CHARACTER: p4
RECIPE: qwen-image-edit-2511-reference
REFERENCE: refs/p4.png
IMAGE PROMPT
The woman in image 1 by a window.
MOTION PROMPT
She speaks.

SHOT 2: s02-still
TECHNIQUE: still-motion
DURATION: 2
RECIPE: z-image-turbo-portrait
SEED: 5
IMAGE PROMPT
A window.

SHOT 3: s03-card
TECHNIQUE: graphic
DURATION: 2
IMAGE PROMPT
Designed card.

SHOT 4: s04-still
TECHNIQUE: still-motion
DURATION: 2
RECIPE: z-image-turbo-portrait
IMAGE PROMPT
A plate.
`;

describe("Generate storyboard queue", () => {
  useTempLibrary();

  it("recipe inputs: reference image for the edit recipe, frame size for text-to-image", async () => {
    expect((await importDirector(null, PASTE)).ok).toBe(true);
    const p = await readProject("sb-test");
    expect(findShot(p, "s01-talk").recipe).toEqual({ id: "qwen-image-edit-2511-reference", inputs: { image: { $file: "refs/p4.png" } } });
    expect(findShot(p, "s02-still").recipe).toEqual({ id: "z-image-turbo-portrait", inputs: { width: 1088, height: 1920, seed: 5 } });
  });

  it("plans missing shots only, skips graphics and approved images; runs one shot at a time", async () => {
    await importDirector(null, PASTE);
    const p = await readProject("sb-test");
    // s04 already has an approved project-file image.
    const s4 = findShot(p, "s04-still");
    await mkdir(projectFile("sb-test", "stills"), { recursive: true });
    await writeFile(projectFile("sb-test", "stills/a.png"), png(64, 64, "a"));
    await writeProject({ ...p, shots: p.shots.map((s) => (s.id === s4.id ? { ...s, startImage: { kind: "file", id: null, file: "stills/a.png", sha256: null, version: null, note: "" } } : s)) });
    await reviewShot("sb-test", s4.id, { decision: "approve", by: "Oscar", target: "image" });
    const q = await readProject("sb-test");
    const plan = await storyboardPlan(q);
    expect(plan.generate).toEqual(["s01-talk", "s02-still"]);
    expect(plan.skipped.map((x) => x.shotId)).toEqual(["s03-card", "s04-still"]);
    expect((await storyboardPlan(q, ["s04-still", "s02-still"])).generate).toEqual(["s02-still"]);

    const calls: string[] = [];
    let inFlight = 0;
    const fake = async (_pid: string, shotId: string) => {
      inFlight++;
      expect(inFlight).toBe(1);
      calls.push(shotId);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      if (shotId === "s02-still") throw new Error("ComfyUI busy");
      return {} as never;
    };
    await startStoryboard("sb-test", undefined, fake);
    await expect(startStoryboard("sb-test", undefined, fake)).rejects.toThrow(/already going/);
    await storyboardSettled();
    expect(calls).toEqual(["s01-talk", "s02-still"]);
    const job = storyboardJob("sb-test")!;
    expect(job.items.map((i) => i.status)).toEqual(["done", "failed"]);
    expect(job.items[1]!.error).toMatch(/busy/);
    expect(job.finishedAt).not.toBeNull();
  });
});
