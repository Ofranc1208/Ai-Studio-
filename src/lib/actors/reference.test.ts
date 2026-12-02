import { readdir } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { png, seedActor, seedScene, useTempLibrary } from "@/lib/testing/library-fixture";
import { loadSceneContext, sceneChecks } from "@/lib/scenes/approval";
import { actorReferenceCheck, actorReferencePins } from "./approval";
import { importMasterReference } from "./reference";
import { actorDir } from "./store";

describe("master reference import", () => {
  useTempLibrary();

  it("writes a new version, never overwrites, resets approval, and invalidates downstream approvals", async () => {
    await seedActor("a1", { approve: true });
    const scene = await seedScene("t1", "a1", { approve: true });
    const a = await importMasterReference("a1", { bytes: png(720, 1280, "v1"), name: "x.png" }, { by: "Owner", source: { provider: "outside", license: "own work", licenseStatus: "cleared" } });
    const b = await importMasterReference("a1", { bytes: png(720, 1280, "v2"), name: "y.png" }, { by: "Owner", source: { provider: "outside", license: "own work" } });
    expect(a.references.masterPortrait).toBe("master_v1.png");
    expect(b.references.masterPortrait).toBe("master_v2.png");
    expect(b.approval.status).toBe("pending_review");
    expect(await readdir(actorDir("a1"))).toEqual(expect.arrayContaining(["master_portrait.png", "master_v1.png", "master_v1.json", "master_v2.png"]));
    expect(actorReferenceCheck(b, await actorReferencePins(b)).ok).toBe(false);
    expect(sceneChecks(await loadSceneContext(scene)).every((c) => c.ok)).toBe(false);
  });

  it("rejects non-images and requires the importer", async () => {
    await seedActor("a1");
    await expect(importMasterReference("a1", { bytes: Buffer.from("x"), name: "x.txt" }, { by: "Owner", source: { provider: "p", license: "l" } })).rejects.toThrow(/must be/);
    await expect(importMasterReference("a1", { bytes: Buffer.from("x"), name: "x.png" }, { by: "Owner", source: { provider: "p", license: "l" } })).rejects.toThrow(/not a readable/);
    await expect(importMasterReference("a1", { bytes: png(), name: "x.png" }, { by: " ", source: { provider: "p", license: "l" } })).rejects.toThrow(/Importer/);
  });
});
