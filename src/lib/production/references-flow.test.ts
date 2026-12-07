import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { locationDir } from "@/lib/locations/store";
import { generateShot } from "@/lib/projects/generate";
import { createProject, projectDir } from "@/lib/projects/store";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";

vi.mock("@/lib/comfy/client", () => ({})); // dry runs must never reach ComfyUI

type Graph = Record<string, { class_type: string; inputs: Record<string, unknown> }>;
type Dry = { graph: Graph; recipe: { id: string }; references: Array<{ key: string; source: string; id: string; role: string }>; dropped: Array<{ source: string; why: string }>; record: { references: { plan: { slots: Array<{ key: string; source: string; path?: string }> } } } };

async function seedLocation(id: string, angles: Record<string, "approved" | "pending_review">) {
  const dir = path.join(locationDir(id), "cinematic");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(locationDir(id), "location.json"), JSON.stringify({ id, displayName: "Corner Cafe", layoutNote: "Counter left, window right.", lighting: "Soft window light." }));
  for (const [angle, status] of Object.entries(angles)) {
    await writeFile(path.join(dir, `${id}_${angle}_v1.png`), png(32, 32, `${id}-${angle}`));
    await writeFile(path.join(dir, `${id}_${angle}_v1.json`), JSON.stringify({ approval: { status } }));
  }
}

describe("Phase 3 references through the real dry-run path (PH1-001, PH1-002)", () => {
  useTempLibrary();

  it("PH1-002: the scene's wardrobe item photo goes in beside the actor master; the prompt says what it is for", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({
      cast: [{ actorId: "a1", voiceId: null }],
      continuity: { wardrobe: "", wardrobes: [{ id: "rain", actorId: "a1", description: "navy raincoat, white sneakers", refFile: "refs/raincoat.png" }], props: [], castSheets: {} },
      storyScenes: [{ id: "lot", order: 1, title: "Parking lot", cast: [{ actorId: "a1", wardrobeId: "rain" }] }],
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "broll-i2v", sceneId: "lot", refs: { characterId: "a1" }, imagePrompt: "She walks to the cars.", recipe: { id: "qwen-image-edit-2511-reference", inputs: { image: { $file: "refs/a1.png" } } } }],
    }));
    await mkdir(path.join(projectDir("demo"), "refs"), { recursive: true });
    await writeFile(path.join(projectDir("demo"), "refs", "raincoat.png"), png(48, 48, "coat"));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as Dry;
    expect(r.recipe.id).toBe("qwen-image-edit-2511-multiref");
    expect(r.references.map((x) => `${x.key} ${x.source}:${x.id}`)).toEqual(["image actor-master:a1", "image2 wardrobe:rain", "image3 repeat:image"]);
    expect(r.graph["16"]!.inputs.image).toBe("dry-run/wardrobe:rain/raincoat.png");
    const positive = String(r.graph["8"]!.inputs.prompt);
    expect(positive).toContain("Image 2 shows the clothing they wear in this scene; dress them in it.");
    expect(positive).toContain("navy raincoat, white sneakers");
    // the generation record keeps the same slot plan the graph was built from
    expect(r.record.references.plan.slots.map((s) => `${s.key} ${s.source}`)).toEqual(["image actor-master", "image2 wardrobe", "image3 repeat"]);
  });

  it("PH1-002: without the photo on disk the wardrobe is words only; nothing is substituted", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({
      cast: [{ actorId: "a1", voiceId: null }],
      continuity: { wardrobe: "", wardrobes: [{ id: "rain", actorId: "a1", description: "navy raincoat", refFile: "refs/raincoat.png" }], props: [], castSheets: {} },
      storyScenes: [{ id: "lot", order: 1, cast: [{ actorId: "a1", wardrobeId: "rain" }] }],
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "broll-i2v", sceneId: "lot", refs: { characterId: "a1" }, imagePrompt: "She walks.", recipe: { id: "qwen-image-edit-2511-reference", inputs: { image: { $file: "refs/a1.png" } } } }],
    }));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as Dry;
    expect(r.recipe.id).toBe("qwen-image-edit-2511-reference");
    expect(r.references.map((x) => x.source)).toEqual(["actor-master"]);
    expect(String(r.graph["8"]!.inputs.prompt)).toContain("navy raincoat");
  });

  it("PH1-001: a person-free shot on the project's set builds on the approved plate matching its camera, not an unapproved one", async () => {
    await seedLocation("corner-cafe", { front: "pending_review", master_wide: "approved" });
    await createProject(plan({
      locations: [{ locationId: "corner-cafe" }],
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "still-motion", imagePrompt: "The empty counter at opening time.", lock: { setId: "corner-cafe", actor: false }, camera: { size: "wide", angle: "front", move: "" }, recipe: { id: "z-image-turbo-portrait", inputs: { width: 1088, height: 1920 } } }],
    }));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as Dry;
    expect(r.recipe.id).toBe("qwen-image-edit-2511-reference");
    expect(r.references.map((x) => `${x.key} ${x.source}:${x.id}`)).toEqual(["image location-plate:master_wide"]);
    expect(r.graph["1"]!.inputs.image).toBe("dry-run/location-plate:master_wide/corner-cafe_master_wide_v1.png");
    expect(String(r.graph["8"]!.inputs.prompt)).toContain("Setting: Corner Cafe. Counter left, window right.");
  });

  it("PH1-001: a set with no approved plate gives no image reference; the shot keeps its text-to-image recipe", async () => {
    await seedLocation("corner-cafe", { master_wide: "pending_review" });
    await createProject(plan({
      locations: [{ locationId: "corner-cafe" }],
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "still-motion", imagePrompt: "The empty counter.", lock: { setId: "corner-cafe", actor: false }, recipe: { id: "z-image-turbo-portrait", inputs: { width: 1088, height: 1920 } } }],
    }));
    const r = (await generateShot("demo", "s1", { step: "keyframe", dryRun: true })) as Dry;
    expect(r.recipe.id).toBe("z-image-turbo-portrait");
    expect(r.references).toEqual([]);
  });
});
