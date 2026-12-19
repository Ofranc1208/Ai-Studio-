import { describe, expect, it } from "vitest";
import { assembleCreative, diagnosticReport, EMPTY_CREATIVE, listsFromCreative, money, resultsMarkdown } from "./transform";

describe("Head of Story text", () => {
  it("formats amounts below and above one cent", () => {
    expect(money(0.0042)).toBe("$0.0042");
    expect(money(0.1)).toBe("$0.10");
  });

  it("keeps claim references and drops a line that has no use", () => {
    const creative = assembleCreative(EMPTY_CREATIVE, {
      ...listsFromCreative(EMPTY_CREATIVE),
      exclude: " one \n\n two ",
      claimPlan: "C1: Name the contrast\nC2\nC3: ",
    });
    expect(creative.exclude).toEqual(["one", "two"]);
    expect(creative.claimPlan).toEqual([
      { id: "C1", use: "Name the contrast" },
      { id: "C2", use: "C2" },
    ]);
  });

  it("writes the copy-all document and omits an empty diagnostic reply", () => {
    const creative = { ...EMPTY_CREATIVE, strategy: "A held fact", headlineOptions: ["One", "Two", "Three"] as [string, string, string], recommendedHeadline: "One", headlineReason: "It is specific.", targetDurationSeconds: 40 };
    const markdown = resultsMarkdown("Godnose", creative, "Two", { lines: [{ id: "l1", narration: "Hello." }], mock: true, approval: { status: "pending" } });
    expect(markdown).toContain("# Godnose");
    expect(markdown).toContain("## YouTube titles");
    expect(markdown).toContain("**Selected:** Two");
    expect(markdown).toContain("40 seconds");
    expect(markdown).toContain("Hello.");
    const diagnostic = diagnosticReport({ at: "t", stage: "contract", summary: "Refused", issues: ["strategy"], reply: "" });
    expect(diagnostic).toContain("Stage: contract");
    expect(diagnostic).not.toContain("## Reply");
  });
});
