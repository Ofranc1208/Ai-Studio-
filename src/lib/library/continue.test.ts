import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { runWorkflow } from "@/lib/comfy/jobs";
import { managedLibraryRoot } from "@/lib/storage/roots";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { COLLECTION_IDS } from "@/lib/wardrobe/collection";
import { generateActorLook, generateLocationMaster, generatePropReference, generateWardrobeBoard, LOCATION_MASTERS, regenerateRejectedMaster, replacePropReference, WARDROBE_BOARDS, boardFile } from "./continue";

vi.mock("@/lib/comfy/client", () => ({}));
vi.mock("@/lib/comfy/jobs", () => ({
  runWorkflow: vi.fn(async () => ({ bytes: Buffer.from("still-bytes"), promptId: "prompt-1", output: {}, elapsedMs: 1 })),
  uploadUnique: vi.fn(async () => ({ ref: "uploaded.png" })),
  uniqueUploadName: (tag: string, slot: string, ext: string) => `${tag}-${slot}${ext}`,
}));
vi.mock("@/lib/projects/gpu-lock", () => ({ holdGpu: () => () => {} }));
vi.mock("@/lib/recipes/preflight", async () => {
  const actual = await vi.importActual<typeof import("@/lib/recipes/preflight")>("@/lib/recipes/preflight");
  return { ...actual, assertModelFiles: vi.fn(async () => {}), assertQueueIdle: vi.fn(async () => {}) };
});

const workflow = vi.mocked(runWorkflow);

describe("library continuation", () => {
  useTempLibrary();
  beforeEach(() => workflow.mockClear());

  it("previews a shared board and an actor look without calling ComfyUI", async () => {
    await seedActor("a1");
    const board = await generateWardrobeBoard("everyday-masculine", 42001, true);
    expect(board).toMatchObject({ dryRun: true, id: "everyday-masculine", seed: 42001 });
    const look = await generateActorLook("a1", "everyday-masculine", 42011, true);
    expect(look).toMatchObject({ dryRun: true, actorId: "a1", id: "everyday-masculine" });
    expect(WARDROBE_BOARDS).toEqual(COLLECTION_IDS);
    expect(LOCATION_MASTERS.map((s) => s.id)).toContain("coastal-living");
    const prop = await generatePropReference({ id: "mug", name: "Mug", prompt: "Exactly one mug." }, 44001, true);
    expect(prop).toMatchObject({ dryRun: true, id: "mug" });
    expect(JSON.stringify(prop)).not.toMatch(/sheetFile/);
    expect(workflow).not.toHaveBeenCalled();
  });

  it("leaves an existing board and writes a new one as pending review", async () => {
    await mkdir(path.dirname(boardFile("everyday-masculine")), { recursive: true });
    await writeFile(boardFile("everyday-masculine"), "already");
    await expect(generateWardrobeBoard("everyday-masculine", 42001, false)).resolves.toMatchObject({ skipped: true, id: "everyday-masculine" });
    expect(workflow).not.toHaveBeenCalled();

    await generateWardrobeBoard("everyday-feminine", 42001, false);
    expect(workflow).toHaveBeenCalledTimes(1);
    const side = JSON.parse(await readFile(path.join(path.dirname(boardFile("everyday-feminine")), "board_v1.json"), "utf8")) as { approval: { status: string } };
    expect(side.approval.status).toBe("pending_review");
  });

  it("skips a location that already has a master and a look that has no outfit file", async () => {
    await seedActor("a1");
    const dir = path.join(managedLibraryRoot(), "scenes-bg", "coastal-living", "cinematic");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "coastal-living_master_wide_v1.png"), "plate");
    const spec = LOCATION_MASTERS.find((s) => s.id === "coastal-living");
    if (!spec) throw new Error("missing coastal-living");
    await expect(generateLocationMaster(spec, 43001, false)).resolves.toMatchObject({ skipped: true });
    await expect(generateActorLook("a1", "everyday-masculine", 42011, false)).resolves.toMatchObject({ skipped: true, reason: "no outfit reference" });
    expect(workflow).not.toHaveBeenCalled();
  });

  it("replaces only a rejected location master and keeps the new plate pending", async () => {
    const dir = path.join(managedLibraryRoot(), "scenes-bg", "coastal-living", "cinematic");
    await mkdir(dir, { recursive: true });
    await expect(regenerateRejectedMaster("coastal-living", "A room.", 43101, false)).resolves.toMatchObject({ skipped: true, reason: "no master" });
    await writeFile(path.join(dir, "coastal-living_master_wide_v1.png"), "old");
    await writeFile(path.join(dir, "coastal-living_master_wide_v1.json"), JSON.stringify({ approval: { status: "approved" } }));
    await expect(regenerateRejectedMaster("coastal-living", "A room.", 43101, true)).resolves.toMatchObject({ skipped: true, reason: "approved" });
    await writeFile(path.join(dir, "coastal-living_master_wide_v1.json"), JSON.stringify({ approval: { status: "rejected" } }));
    const preview = await regenerateRejectedMaster("coastal-living", "A room.", 43101, true);
    expect(preview).toMatchObject({ dryRun: true, version: 2 });
    expect(workflow).not.toHaveBeenCalled();
    const made = await regenerateRejectedMaster("coastal-living", "A room.", 43101, false);
    expect(made).toMatchObject({ skipped: false, version: 2 });
    const side = JSON.parse(await readFile(path.join(dir, "coastal-living_master_wide_v2.json"), "utf8")) as { approval: { status: string } };
    expect(side.approval.status).toBe("pending_review");
  });

  it("does not attach a prop reference to a project or keep an earlier approval", async () => {
    const dir = path.join(managedLibraryRoot(), "props", "mug");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "ref_v1.png"), "old");
    await expect(generatePropReference({ id: "mug", name: "Mug", prompt: "Exactly one mug." }, 44001, false)).resolves.toMatchObject({ skipped: true });
    await writeFile(path.join(dir, "prop.json"), JSON.stringify({ id: "mug", hold: "old hold", approval: { status: "approved", by: "Owner", at: "then" } }));
    const next = await replacePropReference({ id: "mug", name: "Mug", prompt: "Exactly one mug." }, 44002);
    expect(next.file).toBe("ref_v2.png");
    const saved = JSON.parse(await readFile(path.join(dir, "prop.json"), "utf8")) as { file: string; approval: { status: string }; sheetFile?: string };
    expect(saved.file).toBe("ref_v2.png");
    expect(saved.approval.status).toBe("pending_review");
    expect(saved.sheetFile).toBeUndefined();
    expect(workflow).toHaveBeenCalledTimes(1);
  });
});
