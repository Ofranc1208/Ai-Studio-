import { describe, expect, it, vi } from "vitest";
import * as registry from "@/lib/models/registry";
import { importMasterReference } from "@/lib/actors/reference";
import { reviewActorReference } from "@/lib/actors/approval";
import { readActor, writeActor } from "@/lib/actors/store";
import { ALL_PASS, png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { loadSceneContext, reviewScene, sceneChecks } from "./approval";
import { promoteScene } from "./promote";
import { attachSceneEvidence, createScene } from "./register";
import { SCENE_CHECK_IDS } from "./schema";
import { readScene } from "./store";

const gen = (o: Record<string, unknown> = {}) => ({ modelId: "z-image-turbo", recipeId: "z-image-turbo-portrait", recipeVersion: "1", recipeFingerprint: null, workflowFile: null, prompt: "p", negative: "", seed: 7, settings: {}, identityMethod: "reference", ...o });

async function experimentalScene(o: Record<string, unknown> = {}) {
  await seedActor("a1", { approve: true });
  await createScene({ id: "s1", kind: "talking", displayName: "s1", description: "", actorId: "a1", projectId: null, generation: gen(o), dialogue: null, experimental: true }, { bytes: png(1088, 1920, "s1"), name: "s.png" });
  return attachSceneEvidence("s1", { bytes: png(10, 10, "cmp"), name: "cmp.png" });
}

describe("experimental scene promotion", () => {
  useTempLibrary();

  it("promotes with verified source, cleared licence, current master and owner checks; records provenance", async () => {
    await experimentalScene();
    const s = await promoteScene("s1", { by: "Owner", checks: ALL_PASS(SCENE_CHECK_IDS) });
    expect(s).toMatchObject({ experimental: false, approval: { status: "approved" }, promotion: { by: "Owner", licenses: [{ modelId: "z-image-turbo", status: "cleared" }] } });
    expect(sceneChecks(await loadSceneContext(s)).every((c) => c.ok)).toBe(true);
  });

  it("blocks models with restricted or absent licence metadata", async () => {
    const real = registry.getModel;
    const spy = vi.spyOn(registry, "getModel").mockImplementation((id) => {
      if (id === "restricted-test-model") {
        return {
          id,
          family: "Test",
          version: "1",
          capabilities: [],
          files: [],
          requiredNodes: [],
          validation: "installed",
          license: { name: "Test Restricted Licence", status: "restricted", territoryNotes: "", source: "" },
          lastSuccessfulExecution: null,
          notes: "",
        };
      }
      return real(id);
    });
    try {
      await experimentalScene({ modelId: "restricted-test-model" });
      await expect(promoteScene("s1", { by: "Owner", checks: ALL_PASS(SCENE_CHECK_IDS) })).rejects.toThrow(/model license restricted-test-model \(license Test Restricted Licence is restricted\)/);
    } finally {
      spy.mockRestore();
    }
  });

  it("blocks an unregistered model and missing seed/recipe; the scene stays experimental", async () => {
    await experimentalScene({ modelId: "some-new-model", seed: null, recipeId: null });
    await expect(promoteScene("s1", { by: "Owner", checks: ALL_PASS(SCENE_CHECK_IDS) })).rejects.toThrow(/seed.*recipe or stored workflow.*not in registry/);
    expect((await readScene("s1")).experimental).toBe(true);
  });

  it("blocks when the master portrait changed since the still was made", async () => {
    await experimentalScene();
    await importMasterReference("a1", { bytes: png(720, 1280, "m2"), name: "m2.png" }, { by: "Owner", source: { provider: "t", license: "t" } });
    await writeActor(await reviewActorReference(await readActor("a1"), { decision: "approved", by: "Owner" }));
    await expect(promoteScene("s1", { by: "Owner", checks: ALL_PASS(SCENE_CHECK_IDS) })).rejects.toThrow(/made against current master/);
  });

  it("still needs every owner check, and normal review still refuses experimental scenes", async () => {
    const s = await experimentalScene();
    await expect(promoteScene("s1", { by: "Owner", checks: { identityVsMaster: "pass" } })).rejects.toThrow(/checks not passed/);
    expect(() => reviewScene({ scene: s, imageSha: s.image.sha256, actor: null, actorPins: {} }, { decision: "approve", by: "Owner", checks: ALL_PASS(SCENE_CHECK_IDS) })).toThrow(/experimental/);
  });
});
