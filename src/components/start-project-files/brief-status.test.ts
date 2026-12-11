import { describe, expect, it } from "vitest";
import type { BriefView } from "../research-brief";
import { briefStatusLabel, shownBrief } from "./brief-status";

const view = (status: string) => ({ status } as BriefView);

describe("brief workspace status", () => {
  it("labels the real brief states without inventing progress", () => {
    expect(briefStatusLabel(null, null)).toBe("Not started");
    expect(briefStatusLabel(view("pending_review"), null)).toBe("Pending review");
    expect(briefStatusLabel(view("approved"), null)).toBe("Approved");
    expect(briefStatusLabel(view("incomplete"), null)).toBe("Incomplete");
    expect(briefStatusLabel(view("rejected"), null)).toBe("Revision requested");
  });

  it("shows the running action while a brief is being written", () => {
    expect(briefStatusLabel(view("approved"), "knowledge")).toBe("Writing…");
    expect(briefStatusLabel(null, "pages")).toBe("Reading pages…");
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
