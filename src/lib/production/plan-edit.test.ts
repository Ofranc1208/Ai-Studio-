import { describe, expect, it } from "vitest";
import { seedActor, seedScene, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { patchShot } from "@/lib/projects/edit-shot";
import { storyboardPlan } from "@/lib/projects/storyboard";
import { effectiveCuts } from "@/lib/projects/shots";
import { createProject, readProject } from "@/lib/projects/store";
import { patchPlan, planView } from "./plan-edit";

const shots = [
  { id: "m", order: 0, durationS: 3, technique: "still-motion" as const, imagePrompt: "the bakery at night, wide", recipe: { id: "z-image-turbo-portrait", inputs: {} } },
  { id: "s1", order: 1, durationS: 3, technique: "still-motion" as const, imagePrompt: "hands knead dough", recipe: { id: "z-image-turbo-portrait", inputs: {} } },
];

describe("editing the contract: scenes, wardrobe and scene masters", () => {
  useTempLibrary();

  it("a scene location change follows shots that were using that location, and leaves a deliberate different set alone", async () => {
    await createProject(plan({ shots, locations: [{ locationId: "bakery", why: "" }, { locationId: "street", why: "" }, { locationId: "alley", why: "" }] }));
    await patchPlan("demo", { storyScenes: [{ id: "night", order: 1, locationId: "bakery" }] });
    await patchShot("demo", "s1", { sceneId: "night", lock: { setId: "bakery" } });
    await patchShot("demo", "m", { sceneId: "night", lock: { setId: "alley" } });
    const p = await patchPlan("demo", { storyScenes: [{ id: "night", order: 1, locationId: "street" }] });
    expect(p.shots.find((s) => s.id === "s1")!.lock.setId).toBe("street");
    expect(p.shots.find((s) => s.id === "m")!.lock.setId).toBe("alley");
  });

  it("refuses scenes that name things the project does not have", async () => {
    await createProject(plan({ shots }));
    await expect(patchPlan("demo", { storyScenes: [{ id: "night", order: 1, locationId: "moon", props: ["ghost"], cast: [{ actorId: "zed" }] }] })).rejects.toThrow(/location moon .*zed is not in this project's cast.*unknown prop ghost/);
    await expect(patchPlan("demo", { storyScenes: [{ id: "a", order: 1 }, { id: "a", order: 2 }] })).rejects.toThrow(/Duplicate scene id a/);
    await expect(patchShot("demo", "s1", { sceneId: "nope" })).rejects.toThrow(/not in the plan/);
  });

  it("a scene master leads the storyboard, is left out of the edit, and holds the scene's other shots until approved", async () => {
    await createProject(plan({ shots }));
    await patchPlan("demo", { storyScenes: [{ id: "night", order: 1, title: "Before dawn", lighting: "tungsten", masterShotId: null }] });
    await patchShot("demo", "m", { sceneId: "night" });
    await patchShot("demo", "s1", { sceneId: "night", link: "same-scene", state: { start: { action: "kneading", positions: "", expression: "", props: [] } } });
    const p = await patchPlan("demo", { storyScenes: [{ id: "night", order: 1, title: "Before dawn", lighting: "tungsten", masterShotId: "m" }] });
    expect(p.shots.find((s) => s.id === "m")!.role).toBe("scene-master");
    expect(effectiveCuts(p).map((c) => c.shotId)).toEqual(["s1"]);
    const sb = await storyboardPlan(p);
    expect(sb.generate).toEqual(["m"]);
    expect(sb.skipped).toContainEqual({ shotId: "s1", why: "waits for the scene master m to be approved (it establishes the set)" });
    const view = await planView("demo");
    expect(view.shots.find((s) => s.shotId === "s1")).toMatchObject({ lighting: { value: "tungsten", from: "scene" }, start: { action: "kneading" } });
    expect(view.contract).toMatch(/^c2:/);
  });

  it("once the master is approved, the scene's shots are queued and the master is offered to them as a reference", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({ shots }));
    await patchPlan("demo", { storyScenes: [{ id: "night", order: 1, masterShotId: null }] });
    await patchShot("demo", "m", { sceneId: "night" });
    await patchShot("demo", "s1", { sceneId: "night" });
    await patchPlan("demo", { storyScenes: [{ id: "night", order: 1, masterShotId: "m" }] });
    await seedScene("demo-m", "a1", { approve: true });
    const { writeProject } = await import("@/lib/projects/store");
    const p0 = await readProject("demo");
    const p = await writeProject({ ...p0, shots: p0.shots.map((s) => (s.id === "m" ? { ...s, startImage: { kind: "scene" as const, id: "demo-m", file: null, sha256: null, version: null, note: "" } } : s)) });
    expect((await storyboardPlan(p)).generate).toEqual(["s1"]);
    const { generateShot } = await import("@/lib/projects/generate");
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as { recipe: { id: string }; route: { why: string }; references: Array<{ key: string; source: string }> };
    // a person-free shot on text-to-image is moved to the edit recipe to build on the approved master
    expect(r.recipe.id).toBe("qwen-image-edit-2511-reference");
    expect(r.route.why).toMatch(/approved set or scene image/);
    expect(r.references.map((x) => `${x.key}:${x.source}`)).toEqual(["image:scene-master"]);
  });
});
