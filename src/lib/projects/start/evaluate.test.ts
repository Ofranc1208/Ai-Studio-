import { describe, expect, it } from "vitest";
import { pickRecommendation, scoreTopics, weightedOverall, type TopicScore } from "./evaluate";

const topics = [
  "Why listed prices for the same bottle often disagree.",
  "What the supplement facts panel shows that the front label does not.",
  "How shoppers mix up two forms that share a similar name.",
] as [string, string, string];

function row(id: "01" | "02" | "03", scores: TopicScore["scores"], eligible: boolean) {
  return {
    id,
    ...scores,
    eligible,
    credibilityNote: eligible ? "Grounded in the source." : "Depends on an unsupported claim.",
  };
}

describe("topic evaluation scoring", () => {
  it("weights criteria to a 0–100 total without trusting model arithmetic", () => {
    expect(weightedOverall({ curiosity: 5, audience: 5, engagement: 5, novelty: 5, value: 5, brand: 5 })).toBe(100);
    expect(weightedOverall({ curiosity: 0, audience: 0, engagement: 0, novelty: 0, value: 0, brand: 0 })).toBe(0);
    expect(weightedOverall({ curiosity: 4, audience: 4, engagement: 4, novelty: 2, value: 4, brand: 4 })).toBe(74);
  });

  it("refuses an ineligible topic even when its creative scores are higher", () => {
    const raw = JSON.stringify({
      evaluations: [
        row("01", { curiosity: 5, audience: 5, engagement: 5, novelty: 5, value: 5, brand: 5 }, false),
        row("02", { curiosity: 3, audience: 3, engagement: 3, novelty: 3, value: 3, brand: 3 }, true),
        row("03", { curiosity: 2, audience: 2, engagement: 2, novelty: 2, value: 2, brand: 2 }, true),
      ],
      comparison: "02 is the honest comparison.",
    });
    const r = scoreTopics(topics, raw);
    expect(r?.topics[0]?.topic).toBe(topics[0]);
    expect(r?.topics[0]?.overall).toBe(100);
    expect(r?.recommendedId).toBe("02");
  });

  it("returns no recommendation when none are eligible", () => {
    const raw = JSON.stringify({
      evaluations: [
        row("01", { curiosity: 4, audience: 4, engagement: 4, novelty: 4, value: 4, brand: 4 }, false),
        row("02", { curiosity: 4, audience: 4, engagement: 4, novelty: 4, value: 4, brand: 4 }, false),
        row("03", { curiosity: 4, audience: 4, engagement: 4, novelty: 4, value: 4, brand: 4 }, false),
      ],
      comparison: "All three invent a study.",
    });
    const r = scoreTopics(topics, raw);
    expect(r?.recommendedId).toBeNull();
    expect(r?.explanation).toMatch(/None of the three/);
  });

  it("breaks ties by curiosity, then audience, then earlier id", () => {
    const base = { curiosity: 3, audience: 3, engagement: 3, novelty: 3, value: 3, brand: 3 };
    const rows: TopicScore[] = (["01", "02", "03"] as const).map((id, i) => ({
      id,
      topic: topics[i]!,
      scores: { ...base, curiosity: id === "03" ? 4 : 3 },
      overall: id === "03" ? weightedOverall({ ...base, curiosity: 4 }) : weightedOverall(base),
      eligible: true,
      credibilityNote: "",
    }));
    expect(pickRecommendation(rows)).toBe("03");
    const tied = rows.map((r) => ({ ...r, scores: base, overall: weightedOverall(base) }));
    expect(pickRecommendation(tied)).toBe("01");
  });

  it("keeps the original strings and rejects a partial sheet", () => {
    expect(scoreTopics(topics, "not json")).toBeNull();
    const raw = JSON.stringify({
      evaluations: [
        row("01", { curiosity: 3, audience: 3, engagement: 3, novelty: 3, value: 3, brand: 3 }, true),
        row("02", { curiosity: 4, audience: 4, engagement: 3, novelty: 3, value: 3, brand: 3 }, true),
        row("03", { curiosity: 2, audience: 2, engagement: 2, novelty: 2, value: 2, brand: 2 }, true),
      ],
      comparison: "02 asks a sharper question.",
    });
    const r = scoreTopics(topics, raw);
    expect(r?.topics.map((t) => t.topic)).toEqual([...topics]);
    expect(r?.recommendedId).toBe("02");
  });
});
