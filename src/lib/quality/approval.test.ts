import { describe, expect, it } from "vitest";
import { AUTOMATED_REVIEWER, approvalCheck, changedPins, decide, effectiveApproval, enforceGate } from "./approval";

describe("approval pins and invalidation", () => {
  const approved = { status: "approved" as const, pins: { a: "1", b: "2" } };
  it("stays approved while every pinned input is unchanged", () => {
    expect(effectiveApproval(approved, { a: "1", b: "2" })).toEqual({ status: "approved" });
  });
  it("is invalidated when a pinned input changes, appears or disappears", () => {
    expect(effectiveApproval(approved, { a: "1", b: "X" })).toMatchObject({ status: "invalidated", reason: expect.stringContaining("b") });
    expect(changedPins(approved.pins, { a: "1" })).toEqual(["b"]);
    expect(changedPins(approved.pins, { a: "1", b: "2", c: "3" })).toEqual(["c"]);
  });
  it("treats approvals without pins (pre-gate records) as needing re-approval", () => {
    expect(effectiveApproval({ status: "approved" }, { a: "1" }).status).toBe("invalidated");
  });
  it("passes non-approved statuses through", () => {
    expect(effectiveApproval({ status: "pending_review" }, {}).status).toBe("pending_review");
    expect(approvalCheck("x", { status: "rejected" }, {})).toEqual({ label: "x", ok: false, reason: "rejected" });
  });
});

describe("enforceGate", () => {
  const checks = [{ label: "portrait", ok: true }, { label: "take", ok: false, reason: "pending_review" }];
  it("refuses unapproved inputs for production work and names them", () => {
    expect(() => enforceGate("Talking clip", checks)).toThrow(/Talking clip refused: unapproved inputs: take \(pending_review\)/);
  });
  it("lets an explicit experiment run and reports what was unapproved", () => {
    expect(enforceGate("Talking clip", checks, { experimental: true })).toEqual({ experimental: true, unapproved: ["take (pending_review)"] });
  });
  it("passes when everything is approved", () => {
    expect(enforceGate("Talking clip", [checks[0]!])).toEqual({ experimental: false, unapproved: [] });
  });
});

describe("decide", () => {
  it("pins inputs on approval only, and requires a reviewer", () => {
    expect(decide({ decision: "approve", by: "Owner", pins: { a: "1" }, at: "t" })).toMatchObject({ status: "approved", pins: { a: "1" } });
    expect(decide({ decision: "reject", by: "Owner", pins: { a: "1" }, at: "t" }).pins).toBeUndefined();
    expect(() => decide({ decision: "approve", by: " ", pins: {}, at: "t" })).toThrow(/Reviewer/);
  });
});

describe("D16: an automated check is never an approval", () => {
  it("decide() refuses the automated reviewer, for approvals and rejections", () => {
    expect(() => decide({ decision: "approve", by: AUTOMATED_REVIEWER, pins: { a: "1" }, at: "t" })).toThrow(/never approve/);
    expect(() => decide({ decision: "reject", by: " studio AUTO-CHECK ", pins: {}, at: "t" })).toThrow(/never approve/);
  });
  it("existing decisions by the automated reviewer count as awaiting the owner's review, at every gate", () => {
    const legacy = { status: "approved" as const, by: AUTOMATED_REVIEWER, at: "t", pins: { a: "1" } };
    expect(effectiveApproval(legacy, { a: "1" })).toMatchObject({ status: "pending_review", reason: expect.stringMatching(/automated check/) });
    expect(approvalCheck("shot s1", legacy, { a: "1" })).toMatchObject({ ok: false });
    expect(effectiveApproval({ status: "rejected", by: AUTOMATED_REVIEWER }, {})).toMatchObject({ status: "pending_review" });
    // the owner's own decision is untouched
    expect(effectiveApproval({ ...legacy, by: "Owner" }, { a: "1" })).toEqual({ status: "approved" });
  });
});
