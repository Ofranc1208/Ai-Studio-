import { describe, expect, it, vi } from "vitest";
import { generateShot } from "@/lib/projects/generate";
import { patchShot } from "@/lib/projects/edit-shot";
import type { Take } from "@/lib/projects/schema";
import { createProject, readProject, writeProject } from "@/lib/projects/store";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { compareRecords, inspectShot } from "./inspect";
import { writeRecord, type GenerationRecord } from "./record";

vi.mock("@/lib/comfy/client", () => ({})); // dry runs must never reach ComfyUI

const take = (o: Partial<Take>): Take => ({ takeId: "cand-1", kind: "scene", id: "demo-s1", file: "a.png", sha256: "h", version: 1, note: "", recipeId: "qwen-image-edit-2511-reference", recipeFingerprint: "f", promptId: "p1", seed: 7, experimental: false, sourceHash: null, at: "2026-12-07T10:00:00Z", ...o });

async function setup() {
  await seedActor("a1", { approve: true });
  await createProject(plan({
    shots: [{ id: "s1", order: 1, durationS: 3, technique: "broll-i2v", refs: { characterId: "a1" }, imagePrompt: "She waits by the door.", motionPrompt: "She turns.", recipe: { id: "qwen-image-edit-2511-reference", inputs: { image: { $file: "refs/a1.png" }, seed: 7 } } }],
  }));
  // a run "as made": the dry-run record with a run attached, written where a real run writes it
  const dry = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as { record: GenerationRecord };
  const recordFile = await writeRecord({ ...dry.record, status: "executed", versionId: "cand-1", run: { promptId: "p1", elapsedMs: 1234, output: { filename: "x.png" } } });
  const p = await readProject("demo");
  await writeProject({ ...p, shots: p.shots.map((s) => ({ ...s, candidates: [take({ takeId: "cand-0", recordFile: undefined }), take({ recordFile })] })) });
  return dry.record;
}

describe("Generation Inspector: planned now vs executed as recorded", () => {
  useTempLibrary();

  it("reads a version's record as recorded, and plans the next run from the current contract", async () => {
    const made = await setup();
    const v = await inspectShot("demo", "s1");
    expect(v.versions.map((x) => [x.versionId, x.record ? "record" : "none"])).toEqual([["cand-0", "none"], ["cand-1", "record"]]);
    expect(v.versions[0]!.missing).toMatch(/before generation records/);
    expect(v.versions[1]!.record!.run).toMatchObject({ promptId: "p1", elapsedMs: 1234 });
    expect(v.planned.keyframe.record!.status).toBe("dry-run");
    expect(compareRecords(v.versions[1]!.record!, v.planned.keyframe.record!)).toEqual([]);
    expect(v.contract).toBe(made.contract);
  });

  it("after an edit the record is unchanged (never rebuilt) and the comparison names what changed", async () => {
    const made = await setup();
    await patchShot("demo", "s1", { imagePrompt: "She waits by the window." });
    const v = await inspectShot("demo", "s1");
    const rec = v.versions[1]!.record!;
    expect(rec.compiled.image).toBe(made.compiled.image);
    expect(rec.original.imagePrompt).toBe("She waits by the door.");
    const changes = compareRecords(rec, v.planned.keyframe.record!);
    expect(changes.map((c) => c.field)).toEqual(["Contract revision", "Image prompt", "Source hash"]);
    expect(changes[1]!.then).toMatch(/^She waits by the door\./);
    expect(changes[1]!.now).toMatch(/^She waits by the window\./);
  });

  it("a clip the run would refuse shows the refusal, and still shows the compiled motion", async () => {
    await setup();
    const v = await inspectShot("demo", "s1");
    expect(v.planned.clip!.blocked).toMatch(/needs a start image/);
    expect(v.planned.clip!.record).toBeNull();
    expect(v.planned.clip!.clip!.motion).toMatch(/^She turns\./);
  });
});
