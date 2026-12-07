import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { actorDir, readActor, writeActor } from "@/lib/actors/store";
import { png, seedActor, seedScene, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { enginePrompts, loadProductionContext } from "./context";
import { freshnessChecks, shotFreshness } from "./freshness";
import { shotStatus } from "./progress";
import type { Project, ProjectInput, Shot } from "./schema";
import { clipSourceOf, keyframeSourceNow } from "./sources";
import { createProject, projectFile, readProject, writeProject } from "./store";

const base: NonNullable<ProjectInput["shots"]>[number] = {
  id: "s1", order: 1, durationS: 3, technique: "broll-i2v", refs: { characterId: "a1" }, imagePrompt: "She reads at the kitchen table", motionPrompt: "she turns a page",
  camera: { size: "medium close-up", angle: "frontal", move: "" },
  continuity: { mustKeep: [], mustNotAppear: ["glasses"] }, lock: { props: ["mug"] },
  recipe: { id: "qwen-image-edit-2511-reference", inputs: { image: { $file: "refs/a1.png" }, seed: 7 } },
};

/** A project whose s1 has a keyframe stamped with the source it has now. */
async function made(): Promise<Project> {
  await seedActor("a1", { approve: true });
  await createProject(plan({ continuity: { wardrobe: "", props: [{ id: "mug", name: "Blue mug", note: "", sheetFile: "refs/mug.png" }], castSheets: {} }, shots: [base] }));
  await writeFile(projectFile("demo", "refs/mug.png"), png(64, 64, "mug1")).catch(async () => {
    const { mkdir } = await import("node:fs/promises");
    await mkdir(path.dirname(projectFile("demo", "refs/mug.png")), { recursive: true });
    await writeFile(projectFile("demo", "refs/mug.png"), png(64, 64, "mug1"));
  });
  const p = await readProject("demo");
  const s = p.shots[0]!;
  const now = await keyframeSourceNow(p, s, enginePrompts(await loadProductionContext(p), s));
  expect(now).toMatch(/^v2:/);
  const cand = { takeId: "cand1", kind: "scene" as const, id: "demo-s1", file: "a.png", sha256: "h", version: 1, note: s.imagePrompt, recipeId: "qwen-image-edit-2511-multiref", recipeFingerprint: "f", promptId: "p", seed: 7, experimental: false, source: null, sourceHash: now, at: "t" };
  return writeProject({ ...p, shots: [{ ...s, candidates: [cand], startImage: { kind: "scene", id: "demo-s1", file: null, sha256: null, version: null, note: "" } }] });
}

const stale = async (p: Project) => (await shotFreshness(p, p.shots[0]!)).candidates.cand1;
const edit = (p: Project, f: (s: Shot) => Shot): Project => ({ ...p, shots: [f(p.shots[0]!)] });

describe("D13: a keyframe goes stale when anything it was made from changes", () => {
  useTempLibrary();

  it("fresh as made; a new seed is a new version, not a stale one", async () => {
    const p = await made();
    expect(await stale(p)).toBe("fresh");
    expect(await stale(edit(p, (s) => ({ ...s, recipe: { ...s.recipe!, inputs: { ...s.recipe!.inputs, seed: 99 } } })))).toBe("fresh");
  });

  it("prompt, wardrobe, MUST lists, camera, props and the set", async () => {
    const p = await made();
    expect(await stale(edit(p, (s) => ({ ...s, imagePrompt: "She reads by the window" })))).toBe("stale");
    expect(await stale(edit(p, (s) => ({ ...s, lock: { ...s.lock, wardrobe: "grey pyjamas" } })))).toBe("stale");
    expect(await stale(edit(p, (s) => ({ ...s, continuity: { ...s.continuity, mustNotAppear: ["glasses", "clocks"] } })))).toBe("stale");
    expect(await stale(edit(p, (s) => ({ ...s, camera: { ...s.camera, size: "wide shot" } })))).toBe("stale");
    expect(await stale(edit(p, (s) => ({ ...s, lock: { ...s.lock, props: [] } })))).toBe("stale");
  });

  it("the prop sheet file, the actor's master portrait and the recipe", async () => {
    const p = await made();
    await writeFile(projectFile("demo", "refs/mug.png"), png(64, 64, "mug2"));
    expect(await stale(p)).toBe("stale");
    await writeFile(projectFile("demo", "refs/mug.png"), png(64, 64, "mug1"));
    expect(await stale(p)).toBe("fresh");
    const a = await readActor("a1");
    await writeFile(path.join(actorDir("a1"), "master_v2.png"), png(720, 1280, "new face"));
    await writeActor({ ...a, references: { ...a.references, masterPortrait: "master_v2.png" } });
    expect(await stale(p)).toBe("stale");
  });

  it("a clip goes stale when its start image, audio or final motion prompt changes", async () => {
    const p = await made();
    const s = p.shots[0]!;
    const prompts = enginePrompts(await loadProductionContext(p), s);
    const t = { takeId: "take1", kind: "file" as const, id: null, file: "clips/a.mp4", sha256: "v", version: null, note: "", recipeId: "ltx-2.5-i2v", recipeFingerprint: "f", promptId: "p", seed: 1, experimental: false, source: null, sourceHash: clipSourceOf(s, prompts, null, null), at: "t" };
    const withTake = edit(p, (x) => ({ ...x, startImage: null, takes: [t], selectedTakeId: "take1" }));
    expect((await shotFreshness(withTake, withTake.shots[0]!)).takes.take1).toBe("fresh");
    const moved = edit(withTake, (x) => ({ ...x, motionPrompt: "she closes the book" }));
    const f = await shotFreshness(moved, moved.shots[0]!);
    expect(f.takes.take1).toBe("stale");
    expect(f).toMatchObject({ takeStale: true, staleInUse: true });
  });
});

describe("G: stale media does not count as approved", () => {
  useTempLibrary();

  it("an approved image made from older inputs is not approved on the dashboard, and blocks the final render", async () => {
    const p = await made();
    await seedScene("demo-s1", "a1", { approve: true });
    expect((await shotStatus(p, p.shots[0]!)).image).toBe("approved");
    const changed = edit(p, (s) => ({ ...s, lock: { ...s.lock, wardrobe: "grey pyjamas" } }));
    const st = await shotStatus(changed, changed.shots[0]!);
    expect(st).toMatchObject({ image: "draft", ready: false, stale: true });
    expect(st.blockers).toContain("image made from older inputs");
    expect(freshnessChecks("s1", await shotFreshness(changed, changed.shots[0]!))).toEqual([expect.objectContaining({ ok: false, reason: expect.stringMatching(/^stale/) })]);
  });
});
