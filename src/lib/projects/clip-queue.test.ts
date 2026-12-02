import { mkdir, writeFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { importDirector } from "@/lib/director/apply";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { png, useTempLibrary } from "@/lib/testing/library-fixture";
import { reviewShot } from "./review";
import { claimGpu, releaseGpu } from "./gpu-lock";
import { clipJob, clipPlan, clipQueueSettled, PROVEN_TALKING, startClips } from "./clip-queue";

const PASTE = `PROJECT
ID: cq-test
TITLE: CQ test
DURATION: 6

SHOT 1: s01-talk
TECHNIQUE: talking
DURATION: 2
CHARACTER: p4
RECIPE: qwen-image-edit-2511-reference
REFERENCE: refs/p4.png
IMAGE PROMPT
The woman in image 1.
MOTION PROMPT
She speaks.

SHOT 2: s02-broll
TECHNIQUE: broll-i2v
DURATION: 2
RECIPE: z-image-turbo-portrait
IMAGE PROMPT
A window.
MOTION PROMPT
Curtain moves.

SHOT 3: s03-still
TECHNIQUE: still-motion
DURATION: 2
RECIPE: z-image-turbo-portrait
IMAGE PROMPT
A plate.
`;

const file = (f: string) => ({ kind: "file" as const, id: null, file: f, sha256: null, version: null, note: "" });

describe("production clip queue", () => {
  useTempLibrary();

  async function setup() {
    expect((await importDirector(null, PASTE)).ok).toBe(true);
    const p = await readProject("cq-test");
    await mkdir(projectFile("cq-test", "stills"), { recursive: true });
    await writeFile(projectFile("cq-test", "stills/a.png"), png(64, 64, "a"));
    await writeFile(projectFile("cq-test", "stills/b.png"), png(64, 64, "b"));
    await writeProject({
      ...p,
      shots: p.shots.map((s) =>
        s.id === "s01-talk" ? { ...s, startImage: file("stills/a.png"), audio: { kind: "voiceTake" as const, id: "v1", file: "t.wav", sha256: null, version: null, note: "" } }
        : s.id === "s02-broll" ? { ...s, startImage: file("stills/b.png") }
        : s),
    });
    return readProject("cq-test");
  }

  it("approved-only by default: unapproved images and voice takes are skipped with a reason; stills are never queued", async () => {
    const p = await setup();
    const plan = await clipPlan(p);
    expect(plan.generate).toEqual([]);
    expect(plan.skipped).toEqual([{ shotId: "s01-talk", why: "image not approved" }, { shotId: "s02-broll", why: "image not approved" }]);
    await reviewShot("cq-test", "s01-talk", { decision: "approve", by: "Oscar", target: "image" });
    const p2 = await readProject("cq-test");
    expect((await clipPlan(p2)).skipped[0]).toEqual({ shotId: "s01-talk", why: "voice take not approved" });
    expect((await clipPlan(p, { experimental: true })).generate).toEqual(["s01-talk", "s02-broll"]);
  });

  it("experimental run: sequential, proven talking settings, respects the shared GPU lock", async () => {
    await setup();
    claimGpu("storyboard other");
    await expect(startClips("cq-test", { experimental: true }, async () => ({}) as never)).rejects.toThrow(/GPU is busy/);
    releaseGpu("storyboard other");

    const calls: Array<{ shotId: string; req: Record<string, unknown> }> = [];
    let inFlight = 0;
    const fake = async (_pid: string, shotId: string, req: Record<string, unknown>) => {
      inFlight++;
      expect(inFlight).toBe(1);
      calls.push({ shotId, req });
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return {} as never;
    };
    await startClips("cq-test", { experimental: true }, fake as never);
    await expect(startClips("cq-test", { experimental: true }, fake as never)).rejects.toThrow(/already going/);
    await clipQueueSettled();
    expect(calls.map((c) => c.shotId)).toEqual(["s01-talk", "s02-broll"]);
    expect(calls[0]!.req).toEqual({ step: "clip", experimental: true, ...PROVEN_TALKING });
    expect(calls[1]!.req).toEqual({ step: "clip", experimental: true });
    expect(clipJob("cq-test")!.items.map((i) => i.status)).toEqual(["done", "done"]);
    expect(() => claimGpu("next")).not.toThrow();
    releaseGpu("next");
  });
});
