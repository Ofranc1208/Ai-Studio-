import { describe, expect, it } from "vitest";
import { createProject, readProject, writeProject } from "@/lib/projects/store";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { renderProgress, renderProject, renderStillCurrent } from "./render";

describe("render registration", () => {
  useTempLibrary();

  it("a project edited while the encode runs is not the current final; an unchanged project still is", async () => {
    await createProject(plan());
    const started = await readProject("demo");
    const fresh = await writeProject({ ...started, brief: { ...started.brief, hook: "A later edit" }, updatedAt: "2026-12-07T00:00:00Z" });
    expect(renderStillCurrent(started, fresh, ["s1"], true)).toEqual({ ok: false, detail: expect.stringMatching(/project changed/) });
    expect(renderStillCurrent(fresh, fresh, ["s1"], false).ok).toBe(true);
    expect(renderStillCurrent(fresh, fresh, ["s1"], true).ok).toBe(false);
  });

  it("a second render of the same project is refused while the first is in progress, and the lock is released when it finishes", async () => {
    await createProject(plan());
    const first = renderProject("demo", { dryRun: true });
    const second = renderProject("demo", { dryRun: true });
    await expect(second).rejects.toThrow(/already running/);
    await expect(first).rejects.toThrow(/no selected take/);
    expect(renderProgress("demo")).toBeNull();
    await expect(renderProject("demo", { dryRun: true })).rejects.toThrow(/no selected take/);
  });

  it("a later selected take or captions file is not the same encode", async () => {
    await createProject(plan());
    const started = await readProject("demo");
    const take = { takeId: "t1", kind: "ugc" as const, id: "c1", file: "a.mp4", sha256: "aaa", version: 1, note: "", recipeId: "x", recipeFingerprint: "f", promptId: "p", seed: 1, experimental: false, sourceHash: null, at: "t" };
    const withTake = { ...started, shots: started.shots.map((s, i) => (i ? s : { ...s, selectedTakeId: "t1", takes: [take] })) };
    const otherTake = { ...withTake, shots: withTake.shots.map((s, i) => (i ? s : { ...s, selectedTakeId: "t2", takes: [take, { ...take, takeId: "t2", sha256: "bbb", file: "b.mp4" }] })) };
    expect(renderStillCurrent(withTake, otherTake, ["s1"], false)).toEqual({ ok: false, detail: expect.stringMatching(/project changed/) });
    expect(renderStillCurrent(started, { ...started, edit: { ...started.edit, captionsFile: "captions.ass" } }, ["s1"], false)).toEqual({ ok: false, detail: expect.stringMatching(/project changed/) });
    expect(renderStillCurrent(withTake, withTake, ["s1"], false).ok).toBe(true);
  });
});
