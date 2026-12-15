import { describe, expect, it } from "vitest";
import { aggregate, blindPair, estimateSuiteUsd, executeCompare, loadPack, scoreWeights, type ArmResult, type EvidencePack } from "./eval-harness";

const pack: EvidencePack = {
  id: "fixture-not-a-production-subject",
  subject: "Fixture",
  story: "A fixture story.",
  title: "A fixture title",
  concern: "",
  brandContext: "",
  sources: [{ id: "S1", title: "Fixture page", text: "Fixture text, not a historical claim." }],
  expectedDiscoveries: [],
  pitfalls: [],
};

describe("brief evaluation harness", () => {
  it("loads a pack, runs injected arms, blinds the order, and totals cost without a provider", async () => {
    expect(scoreWeights().research + scoreWeights().discoveries + scoreWeights().creative + scoreWeights().story + scoreWeights().audience + scoreWeights().platform).toBe(100);
    expect(loadPack(pack).id).toBe(pack.id);
    expect(() => loadPack({})).toThrow(/evidence pack/);
    const results = await executeCompare(pack, [
      { name: "baseline", run: async () => ({ arm: "baseline", text: "baseline", chargedUsd: 0.1, model: "gpt-6.2-sol", effort: "high" }) },
      { name: "candidate", run: async () => ({ arm: "candidate", text: "candidate", chargedUsd: 0.12, model: "gpt-6.2-sol", effort: "high" }) },
    ]);
    expect(results.map((row) => row.arm)).toEqual(["baseline", "candidate"]);
    const blinded = blindPair(results as [ArmResult, ArmResult], 1);
    expect(blinded.A.arm).toBe("candidate");
    expect(blinded.key.A).toBe("candidate");
    const summary = aggregate([{ winner: "candidate", scores: [70, 80], factualRegressions: 0 }]);
    expect(summary.wins.candidate).toBe(1);
    expect(summary.median).toBe(75);
    expect(estimateSuiteUsd()).toBe(13.8);
  });
});
