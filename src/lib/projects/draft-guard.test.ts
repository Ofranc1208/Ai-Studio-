import { describe, expect, it } from "vitest";
import { generateDirector } from "@/lib/director/llm";
import { effectiveApproval } from "@/lib/quality/approval";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { draftJob, draftSettled, startDraft } from "./draft";
import { legacyDraftRefusal } from "./legacy-draft";
import { scriptPins } from "./script-review";
import { createProject, readProject, writeProject } from "./store";
import { writeStory } from "./write-story";

const fmt = { durationS: 10, width: 1080, height: 1920, fps: 30, maxCutS: 3 };

async function saveScript(id: string, script: {
  source?: "" | "youtube-shorts";
  mock?: boolean;
  narration: string;
  status: "approved" | "pending_review";
  pins?: Record<string, string>;
}) {
  const created = await createProject({ id, displayName: id, brandId: "zynava", format: fmt, brief: { topic: "compare blender prices" } });
  await writeProject({
    ...created,
    briefLocked: true,
    script: {
      ...created.script,
      source: script.source ?? "",
      mock: script.mock ?? false,
      lines: [{ id: "L1", speaker: null, narration: script.narration, voiceDirection: "", authorizationIds: [] }],
      approval: {
        status: script.status,
        by: script.status === "approved" ? "Owner" : null,
        at: script.status === "approved" ? "2026-12-18T00:00:00.000Z" : null,
        ...(script.pins ? { pins: script.pins } : {}),
      },
    },
  });
  return readProject(id);
}

describe("approved YouTube Shorts draft protection", () => {
  useTempLibrary();

  it("refuses a stale approved Short before Draft or the story writer can change it", async () => {
    const project = await saveScript("stale-short", {
      source: "youtube-shorts",
      narration: "The approved line stays.",
      status: "approved",
      pins: { "script.lines": "not-the-current-hash" },
    });
    expect(project.script.approval.status).toBe("approved");
    expect(effectiveApproval(project.script.approval, scriptPins(project)).status).toBe("invalidated");
    expect(legacyDraftRefusal(project)).toMatch(/cannot be replaced/);

    let drafted = false;
    await expect(startDraft(project.id, {
      suggestCast: async () => { drafted = true; return { picks: [], source: "luna" }; },
      suggestLocations: async () => ({ picks: [], source: "luna" }),
      writeStory: async () => { drafted = true; throw new Error("The writer was called."); },
      startStoryboard: async () => { drafted = true; throw new Error("The still queue was called."); },
      startClips: async () => { drafted = true; throw new Error("The clip queue was called."); },
      makeVoiceTakes: async () => [],
      polishScript: async () => null,
      makeTextCards: async () => ({ made: [], skipped: [] }),
      renderPreview: async () => { drafted = true; return {}; },
    })).rejects.toThrow(/cannot be replaced/);
    expect(drafted).toBe(false);
    expect(draftJob(project.id)).toBeNull();

    let called = false;
    const generate = (async () => {
      called = true;
      throw new Error("The model was called.");
    }) as typeof generateDirector;
    await expect(writeStory(project.id, generate)).rejects.toThrow(/cannot be replaced/);
    expect(called).toBe(false);

    const kept = await readProject(project.id);
    expect(kept.script.lines.map((line) => line.narration)).toEqual(["The approved line stays."]);
    expect(kept.script.approval.status).toBe("approved");
    expect(kept.cast).toEqual([]);
    expect(kept.history.some((entry) => entry.event === "draft_run")).toBe(false);
  });

  it("leaves a pending Short and an approved project from another path on the existing draft checks", async () => {
    const pending = await saveScript("pending-short", {
      source: "youtube-shorts",
      narration: "Not approved yet.",
      status: "pending_review",
    });
    expect(legacyDraftRefusal(pending)).toBeNull();
    let wrote = false;
    const job = await startDraft(pending.id, {
      suggestCast: async () => ({ picks: [], source: "luna" }),
      suggestLocations: async () => ({ picks: [], source: "luna" }),
      writeStory: async () => { wrote = true; throw new Error("not this test"); },
      startStoryboard: async () => { throw new Error("not this test"); },
      startClips: async () => { throw new Error("not this test"); },
      makeVoiceTakes: async () => [],
      polishScript: async () => null,
      makeTextCards: async () => ({ made: [], skipped: [] }),
      renderPreview: async () => ({}),
    });
    await draftSettled();
    expect(job.steps.find((step) => step.id === "cast")?.detail).toMatch(/No approved actors/);
    expect(wrote).toBe(false);
    expect((await readProject(pending.id)).script.lines[0]?.narration).toBe("Not approved yet.");

    const other = await saveScript("other-video", {
      narration: "An approved line from another path.",
      status: "approved",
      pins: { "script.lines": "also-stale" },
    });
    expect(legacyDraftRefusal(other)).toBeNull();
    expect(other.script.approval.status).toBe("approved");
    expect(effectiveApproval(other.script.approval, scriptPins(other)).status).toBe("invalidated");
  });
});
