import { describe, expect, it } from "vitest";
import type { BriefView } from "../research-brief";
import { approvalOpen, briefStatusLabel, shownBrief } from "./brief-status";

const view = (status: string) => ({ status } as BriefView);

describe("brief workspace status", () => {
  it("labels the real brief states without inventing progress", () => {
    expect(briefStatusLabel(null, false)).toBe("Not started");
    expect(briefStatusLabel(view("pending_review"), false)).toBe("Pending review");
    expect(briefStatusLabel(view("approved"), false)).toBe("Approved");
    expect(briefStatusLabel(view("incomplete"), false)).toBe("Incomplete");
    expect(briefStatusLabel(view("rejected"), false)).toBe("Revision requested");
  });

  it("shows the running action while a brief is being written", () => {
    expect(briefStatusLabel(view("approved"), true)).toBe("Researching…");
    expect(briefStatusLabel(null, true)).toBe("Researching…");
  });

  it("closes approval while a brief is being researched", () => {
    expect(approvalOpen("pending_review", false)).toBe(true);
    expect(approvalOpen("rejected", false)).toBe(true);
    expect(approvalOpen("pending_review", true)).toBe(false);
    expect(approvalOpen("rejected", true)).toBe(false);
    expect(approvalOpen("approved", false)).toBe(false);
    expect(approvalOpen(undefined, false)).toBe(false);
  });

  it("shows a pending draft first and otherwise keeps the current brief", () => {
    const current = view("approved");
    const draft = view("pending_review");
    expect(shownBrief(current, draft)).toBe(draft);
    expect(shownBrief(current, null)).toBe(current);
    expect(shownBrief(current, view("rejected"))).toBe(current);
    expect(shownBrief(null, null)).toBeNull();
  });
});
