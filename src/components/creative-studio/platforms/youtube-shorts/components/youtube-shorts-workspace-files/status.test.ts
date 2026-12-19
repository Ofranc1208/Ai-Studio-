import { describe, expect, it } from "vitest";
import { departmentRows, reviewingVisualProposal, storyStatus } from "./status";
import type { BriefRecord, FailureRecord } from "./types";
import { EMPTY_CREATIVE } from "./transform";

const estimate = { usd: 0.02, ceilingUsd: 0.1 };

function brief(overrides: Partial<BriefRecord> = {}): BriefRecord {
  return {
    revision: "rev-1",
    status: "pending_review",
    publicationBlocked: false,
    blockReason: "",
    updatedAt: "2026-12-17T12:00:00.000Z",
    creative: { ...EMPTY_CREATIVE, strategy: "Saved" },
    selectedHeadline: "Saved title",
    facts: { allowed: [], undecided: [], refused: [] },
    approval: null,
    ...overrides,
  };
}

function failure(overrides: Partial<FailureRecord> = {}): FailureRecord {
  return {
    at: "2026-12-17T13:00:00.000Z",
    stage: "contract",
    summary: "The reply was refused.",
    issues: ["strategy is empty"],
    reply: "",
    ...overrides,
  };
}

describe("Head of Story status", () => {
  it("offers spoken generation once the content brief is approved", () => {
    const approved = storyStatus({ operation: null, brief: brief({ status: "approved" }), failure: null, estimate });
    expect(approved.spokenReady).toBe(true);
    expect(approved.generateLabel).toBe("Regenerate Content Brief");
    expect(approved.stateLabel).toBe("Content Brief approved");
    const pending = storyStatus({ operation: null, brief: brief(), failure: null, estimate });
    expect(pending.spokenReady).toBe(false);
    expect(pending.generateLabel).toBe("Regenerate Content Brief");
  });

  it("labels the row from busy, failure, emptiness, staleness, and review, in that order", () => {
    expect(storyStatus({ operation: "brief", brief: null, failure: null, estimate }).stateLabel).toBe("Generating");
    expect(storyStatus({ operation: "brief", brief: null, failure: null, estimate }).generateLabel).toBe("Generating…");
    expect(storyStatus({ operation: null, brief: null, failure: failure(), estimate }).stateLabel).toBe("Generation failed");
    expect(storyStatus({ operation: null, brief: null, failure: null, estimate }).stateLabel).toBe("Not generated");
    expect(storyStatus({ operation: null, brief: null, failure: null, estimate }).generateLabel).toBe("Generate Content Brief");
    expect(storyStatus({ operation: null, brief: brief({ status: "stale", blockReason: "The Master Brief changed." }), failure: null, estimate }).stateLabel).toBe("Stale");
    expect(storyStatus({ operation: null, brief: brief({ publicationBlocked: true, blockReason: "A claim was revoked." }), failure: null, estimate }).tone).toBe("warn");
    expect(storyStatus({ operation: null, brief: brief({ status: "approved" }), failure: null, estimate })).toMatchObject({ stateLabel: "Content Brief approved", tone: "ok" });
    expect(storyStatus({ operation: "spoken", brief: brief({ status: "approved" }), failure: null, estimate }).stateLabel).toBe("Content Brief approved");
    expect(storyStatus({ operation: null, brief: brief({ status: "rejected" }), failure: null, estimate }).stateLabel).toBe("Rejected");
    expect(storyStatus({ operation: null, brief: brief(), failure: null, estimate })).toMatchObject({ stateLabel: "Content Brief awaiting approval", tone: "brass" });
  });

  it("treats a newer failure as the current result and an older failure as history", () => {
    const saved = brief({ updatedAt: "2026-12-17T12:00:00.000Z" });
    const newer = storyStatus({ operation: null, brief: saved, failure: failure({ at: "2026-12-17T13:00:00.000Z" }), estimate });
    expect(newer.failed).toBe(true);
    expect(newer.retryVisible).toBe(true);
    expect(newer.regenerateVisible).toBe(false);
    expect(newer.generateLabel).toBe("Retry");
    const older = storyStatus({ operation: null, brief: saved, failure: failure({ at: "2026-12-17T11:00:00.000Z" }), estimate });
    expect(older.failed).toBe(false);
    expect(older.stateLabel).toBe("Content Brief awaiting approval");
    expect(storyStatus({ operation: null, brief: brief({ updatedAt: undefined }), failure: failure(), estimate }).failed).toBe(true);
  });

  it("disables approval while the brief is stale and leaves rejection available", () => {
    const stale = storyStatus({ operation: null, brief: brief({ status: "stale" }), failure: null, estimate });
    expect(stale.approveDisabled).toBe(true);
    expect(stale.rejectDisabled).toBe(false);
    const open = storyStatus({ operation: null, brief: brief(), failure: null, estimate });
    expect(open.approveDisabled).toBe(false);
    expect(open.generateDisabled).toBe(false);
    expect(storyStatus({ operation: null, brief: null, failure: null, estimate: null }).generateDisabled).toBe(true);
  });
});

describe("Shorts department progression", () => {
  const base = { operation: null, failure: null, estimate };

  it("keeps Head of Story in progress after the content brief is approved and before a spoken story exists", () => {
    const rows = departmentRows({ ...base, brief: brief({ status: "approved", approval: { by: "Owner", at: "2026-12-18T00:00:00.000Z" } }), spoken: { lines: [], mock: false, fresh: false, approval: { status: "pending_review" } } });
    expect(rows.story).toMatchObject({
      stateLabel: "In progress",
      detail: "Content Brief approved. Spoken narrative not generated.",
      action: "spoken",
      actionLabel: "Generate Spoken Story",
    });
    expect(rows.visual).toMatchObject({ stateLabel: "Waiting", detail: "Waiting for approved spoken narrative.", action: null });
    expect(rows.production.stateLabel).toBe("Later");
    expect(rows.motion.stateLabel).toBe("Later");
    expect(rows.final.stateLabel).toBe("Later");
  });

  it("asks for spoken approval before treating the narration as finished", () => {
    const rows = departmentRows({
      ...base,
      brief: brief({ status: "approved" }),
      spoken: { lines: [{ id: "l1", narration: "A line." }], mock: false, fresh: true, approval: { status: "pending_review" } },
    });
    expect(rows.story).toMatchObject({ stateLabel: "In progress", action: "approve-story", actionLabel: "Approve Spoken Story" });
    expect(rows.visual.stateLabel).toBe("Waiting");
  });

  it("marks Head of Story complete and Visual Director ready only after the narration is approved and current", () => {
    const ready = departmentRows({
      ...base,
      brief: brief({ status: "approved" }),
      spoken: { lines: [{ id: "l1", narration: "A line." }], mock: false, fresh: true, approval: { status: "approved" } },
    });
    expect(ready.story).toMatchObject({ stateLabel: "Complete", detail: "Creative strategy and narration approved.", action: null });
    expect(ready.visual).toMatchObject({ stateLabel: "Ready", detail: "Approved narration is ready for a shot outline.", action: "outline", actionLabel: "Create shot outline" });
    const stale = departmentRows({
      ...base,
      brief: brief({ status: "approved" }),
      spoken: { lines: [{ id: "l1", narration: "A line." }], mock: false, fresh: false, approval: { status: "approved" } },
    });
    expect(stale.story.stateLabel).not.toBe("Complete");
    expect(stale.visual.stateLabel).toBe("Waiting");
  });

  it("keeps the content brief approved while the spoken story is being written", () => {
    const rows = departmentRows({
      ...base,
      operation: "spoken",
      brief: brief({ status: "approved" }),
      spoken: { lines: [], mock: false, fresh: false, approval: { status: "pending_review" } },
    });
    expect(storyStatus({ operation: "spoken", brief: brief({ status: "approved" }), failure: null, estimate }).stateLabel).toBe("Content Brief approved");
    expect(rows.story).toMatchObject({ stateLabel: "Writing spoken story", actionLabel: "Generate Spoken Story", actionDisabled: true });
    expect(rows.visual.stateLabel).toBe("Waiting");
  });

  it("chooses the visual action from the outline and the saved proposal", () => {
    const approved = { lines: [{ id: "l1", narration: "A line." }], mock: false, fresh: true, approval: { status: "approved" } };
    const outlined = departmentRows({ ...base, brief: brief({ status: "approved" }), spoken: { ...approved, shots: [{ id: "s01" }] } });
    expect(outlined.visual).toMatchObject({ action: "visual", actionLabel: "Generate visual direction" });
    const ready = departmentRows({ ...base, brief: brief({ status: "approved" }), spoken: { ...approved, shots: [{ id: "s01" }], visualProposal: { fresh: true, staleReason: null, applied: false, handedOff: false } } });
    expect(ready.visual).toMatchObject({ action: "review", actionLabel: "Review visual direction" });
    expect(ready.production.stateLabel).toBe("Later");
    expect(reviewingVisualProposal({ fresh: true, handedOff: false })).toBe(true);
    expect(reviewingVisualProposal({ fresh: true, handedOff: true })).toBe(false);
    expect(reviewingVisualProposal({ fresh: false, handedOff: false })).toBe(false);
    expect(reviewingVisualProposal(null)).toBe(false);
    const noted = departmentRows({ ...base, brief: brief({ status: "approved" }), spoken: { ...approved, shots: [{ id: "s01" }], visualProposal: { fresh: true, staleReason: null, applied: true, handedOff: false } } });
    expect(noted.visual).toMatchObject({ action: "review", actionLabel: "Review visual direction" });
    const done = departmentRows({ ...base, brief: brief({ status: "approved" }), spoken: { ...approved, shots: [{ id: "s01" }], visualProposal: { fresh: true, staleReason: null, applied: true, handedOff: true } } });
    expect(done.visual).toMatchObject({ stateLabel: "Complete", action: null });
    expect(done.production).toMatchObject({ stateLabel: "Not started", detail: "Preparation has not started." });
    const stale = departmentRows({ ...base, brief: brief({ status: "approved" }), spoken: { ...approved, shots: [{ id: "s01" }], visualProposal: { fresh: false, staleReason: "The spoken story changed after this visual proposal.", applied: false, handedOff: false } } });
    expect(stale.visual).toMatchObject({ stateLabel: "Stale", actionLabel: "Regenerate visual direction" });
  });
});
