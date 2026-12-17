import { describe, expect, it } from "vitest";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { draftJob, draftSettled, startDraft, cancelDraft, type DraftDeps } from "./draft";
import { createProject, readProject, writeProject } from "./store";
import type { StoryboardJob } from "./storyboard";

const fmt = { durationS: 10, width: 1080, height: 1920, fps: 30, maxCutS: 3 };

function deps(over: Partial<DraftDeps> = {}): DraftDeps {
  return {
    suggestCast: async () => ({ picks: [{ id: "ann", why: "warm" }, { id: "bob", why: "ok" }], source: "luna" }),
    suggestLocations: async () => ({ picks: [], source: "luna" }),
    writeStory: async (id) => {
      const p = await readProject(id);
      await writeProject({ ...p, script: { ...p.script, lines: [{ id: "L1", speaker: null, narration: "Hi.", voiceDirection: "", authorizationIds: [] }] }, shots: [{ ...p.shots[0]!, id: "s1", order: 1, durationS: 6, technique: "still-motion" } as never] });
      return { draft: { rounds: [{ scores: { total: 92 } }] } as never, summary: null, paced: [] };
    },
    startStoryboard: async () => { throw new Error("Nothing to generate: every selected shot is approved"); },
    startClips: async () => { throw new Error("not expected"); },
    makeVoiceTakes: async () => [],
    polishScript: async () => null,
    makeTextCards: async () => ({ made: [], skipped: [] }),
    renderPreview: async () => ({}),
    ...over,
  };
}

async function approveBrief(id: string) {
  const project = await readProject(id);
  await writeProject({ ...project, briefLocked: true });
}

describe("Draft my video", () => {
  useTempLibrary();

  it("refuses to draft before the brief is approved", async () => {
    await createProject({ id: "open", displayName: "Open", brandId: "zynava", format: fmt, brief: { topic: "compare blender prices" } });
    await expect(startDraft("open", deps())).rejects.toThrow(/Approve the Master Content Brief/);
  });

  it("needs a brand and an idea", async () => {
    await createProject({ id: "nob", displayName: "N", format: fmt, brief: { topic: "x idea" } });
    await expect(startDraft("nob", deps())).rejects.toThrow(/brand/);
  });

  it("auto-picks the #1 actor, keeps chosen scenes, writes, paces to 3 s and reports each step", async () => {
    await seedActor("ann", { approve: true });
    await createProject({ id: "d1", displayName: "D1", brandId: "zynava", format: fmt, brief: { topic: "compare blender prices" }, locations: [{ locationId: "cafe", why: "" }], shots: [{ id: "s0", order: 1, durationS: 2, technique: "still-motion" }] });
    await approveBrief("d1");
    // a project with shots but no lines still gets the writer
    const job = await startDraft("d1", deps());
    await draftSettled();
    const st = Object.fromEntries(draftJob("d1")!.steps.map((s) => [s.id, s.status]));
    expect(job.finishedAt).not.toBeNull();
    expect(st).toEqual({ cast: "done", scenes: "skipped", story: "done", pacing: "done", stills: "skipped", voices: "skipped", clips: "skipped", preview: "done" });
    const p = await readProject("d1");
    expect(p.cast[0]!.actorId).toBe("ann");
    expect(p.shots.every((s) => s.durationS <= 3)).toBe(true);
    expect(p.history.at(-1)!.event).toBe("draft_run");
  });

  it("runs the advisory still check after the stills and reports flags and unchecked stills, remaking nothing", async () => {
    await seedActor("ann", { approve: true });
    await createProject({ id: "d3", displayName: "D3", brandId: "zynava", format: fmt, brief: { topic: "compare blender prices" }, cast: [{ actorId: "ann", voiceId: null, role: "" }], locations: [{ locationId: "cafe", why: "" }] });
    await approveBrief("d3");
    await startDraft("d3", deps({ checkStills: async () => ({ passed: ["s1"], flagged: [{ shotId: "s2", why: "wrongObject: wine bottles" }], notChecked: [{ shotId: "s3", why: "not checked: OpenAI 500" }] }) }));
    await draftSettled();
    expect(draftJob("d3")!.steps.find((s) => s.id === "stills")!.detail).toMatch(/advisory, for your review\): 1 passed; 1 flagged \(s2: wrongObject: wine bottles\); 1 not checked \(s3: not checked: OpenAI 500\)/);
  });

  it("stops at a failed step and can be cancelled while stills run", async () => {
    await createProject({ id: "d2", displayName: "D2", brandId: "zynava", format: fmt, brief: { topic: "compare prices" }, cast: [{ actorId: "ann", voiceId: null, role: "" }], locations: [{ locationId: "cafe", why: "" }], script: { lines: [{ id: "L1", narration: "Hi." }] }, shots: [{ id: "s1", order: 1, durationS: 2, technique: "still-motion" }] });
    await approveBrief("d2");
    const sb: StoryboardJob = { projectId: "d2", startedAt: "t", finishedAt: null, cancel: false, items: [{ shotId: "s1", status: "running" }] };
    await startDraft("d2", deps({ startStoryboard: async () => { setTimeout(() => { sb.items[0]!.status = "cancelled"; sb.finishedAt = "t2"; }, 1500); return sb; } }));
    await new Promise((r) => setTimeout(r, 300));
    expect(cancelDraft("d2")!.cancel).toBe(true);
    await draftSettled();
    const st = Object.fromEntries(draftJob("d2")!.steps.map((s) => [s.id, s.status]));
    expect(st.stills).toBe("cancelled");
    expect(st.voices).toBe("cancelled");
    expect(st.clips).toBe("cancelled");
    expect(st.preview).toBe("cancelled");

    await startDraft("d2", deps({ startStoryboard: async () => { throw new Error("The GPU is busy (x)"); } }));
    await draftSettled();
    const s2 = draftJob("d2")!.steps;
    expect(s2.find((s) => s.id === "stills")!.status).toBe("failed");
    expect(s2.find((s) => s.id === "clips")!.status).toBe("cancelled");
  });
});
