import { describe, expect, it } from "vitest";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 } from "@/lib/media/hash";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { evaluateTopics, explanationFor, pickRecommendation, scoreTopics, weightedOverall, type TopicScore } from "./evaluate";
import { assembleEvalBrief } from "./evaluate-files/brief";
import { classifyCreativeFailure } from "./failure";

const topics = [
  "Why listed prices for the same bottle often disagree.",
  "What the supplement facts panel shows that the front label does not.",
  "How shoppers mix up two forms that share a similar name.",
] as [string, string, string];

const notes = {
  curiosityNote: "The question is specific.",
  audienceNote: "A shopper can recognize it.",
  engagementNote: "There is one point to repeat.",
  noveltyNote: "The angle is not the obvious restatement.",
  valueNote: "It separates two readings of the label.",
  brandNote: "It teaches without advertising.",
};

function row(id: "01" | "02" | "03", scores: NonNullable<TopicScore["scores"]>, eligible: boolean, assessment?: string) {
  return {
    id,
    ...scores,
    eligible,
    credibilityNote: eligible ? "Grounded in the source." : "Depends on an unsupported claim.",
    assessment: assessment ?? `This topic ${id} stands on its own facts.`,
    ...notes,
  };
}

describe("topic evaluation scoring", () => {
  it("weights criteria to a 0–100 total without trusting model arithmetic", () => {
    expect(weightedOverall({ curiosity: 5, audience: 5, engagement: 5, novelty: 5, value: 5, brand: 5 })).toBe(100);
    expect(weightedOverall({ curiosity: 0, audience: 0, engagement: 0, novelty: 0, value: 0, brand: 0 })).toBe(0);
    expect(weightedOverall({ curiosity: 4, audience: 4, engagement: 4, novelty: 2, value: 4, brand: 4 })).toBe(76);
  });

  it("treats brand below 3 as ineligible even when the model marked eligible", () => {
    const five = { curiosity: 5, audience: 5, engagement: 5, novelty: 5, value: 5, brand: 1 };
    const cobbler = JSON.stringify({
      evaluations: [row("01", five, true), row("02", five, true), row("03", five, true)],
      comparison: "All three are fine.",
    });
    const scored = scoreTopics(topics, cobbler);
    expect(scored?.recommendedId).toBeNull();
    expect(scored?.topics.every((t) => !t.eligible)).toBe(true);

    const three = { ...five, brand: 3 };
    const borderline = JSON.stringify({
      evaluations: [row("01", three, true), row("02", { ...three, curiosity: 4 }, true), row("03", three, true)],
      comparison: "01 edges out.",
    });
    const ok = scoreTopics(topics, borderline);
    expect(ok?.topics[0]?.overall).toBe(90);
    expect(ok?.recommendedId).toBe("01");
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
    const scored = scoreTopics(topics, raw);
    expect(scored?.topics[0]?.topic).toBe(topics[0]);
    expect(scored?.topics[0]?.overall).toBe(100);
    expect(scored?.recommendedId).toBe("02");
    expect(scored?.explanation).toBe("This topic 02 stands on its own facts.");
  });

  it("returns no recommendation and does not append the comparison", () => {
    const raw = JSON.stringify({
      evaluations: [
        row("01", { curiosity: 4, audience: 4, engagement: 4, novelty: 4, value: 4, brand: 4 }, false),
        row("02", { curiosity: 4, audience: 4, engagement: 4, novelty: 4, value: 4, brand: 4 }, false),
        row("03", { curiosity: 4, audience: 4, engagement: 4, novelty: 4, value: 4, brand: 4 }, false),
      ],
      comparison: "01 should still win because it is more exciting.",
    });
    const scored = scoreTopics(topics, raw);
    expect(scored?.recommendedId).toBeNull();
    expect(scored?.explanation).toContain("None of the three titles qualified.");
    expect(scored?.explanation).not.toContain("01");
    expect(scored?.modelComparison).toContain("01 should still win");
  });

  it("breaks ties by curiosity, then audience, then earlier id", () => {
    const base = { curiosity: 3, audience: 3, engagement: 3, novelty: 3, value: 3, brand: 3 };
    const blank = { curiosity: "", audience: "", engagement: "", novelty: "", value: "", brand: "" };
    const rows: TopicScore[] = (["01", "02", "03"] as const).map((id, i) => ({
      id,
      topic: topics[i]!,
      evaluated: true,
      scores: { ...base, curiosity: id === "03" ? 4 : 3 },
      overall: id === "03" ? weightedOverall({ ...base, curiosity: 4 }) : weightedOverall(base),
      eligible: true,
      credibilityNote: "Grounded.",
      assessment: `Assessment ${id}.`,
      notes: blank,
    }));
    expect(pickRecommendation(rows)).toBe("03");
    const tied = rows.map((row) => ({ ...row, scores: base, overall: weightedOverall(base) }));
    expect(pickRecommendation(tied)).toBe("01");
    const audience = tied.map((row) => ({ ...row, scores: { ...base, audience: row.id === "02" ? 4 : 3 } }));
    expect(pickRecommendation(audience)).toBe("02");
  });

  it("keeps the original strings and rejects a sheet that omits the assessment", () => {
    expect(scoreTopics(topics, "not json")).toBeNull();
    const raw = JSON.stringify({
      evaluations: [
        row("01", { curiosity: 3, audience: 3, engagement: 3, novelty: 3, value: 3, brand: 3 }, true),
        row("02", { curiosity: 4, audience: 4, engagement: 3, novelty: 3, value: 3, brand: 3 }, true, "This one stays on the facts panel."),
        row("03", { curiosity: 2, audience: 2, engagement: 2, novelty: 2, value: 2, brand: 2 }, true),
      ],
      comparison: "02 asks a sharper question.",
    });
    const scored = scoreTopics(topics, raw);
    expect(scored?.topics.map((topic) => topic.topic)).toEqual([...topics]);
    expect(scored?.recommendedId).toBe("02");
    expect(scored?.explanation).toBe("This one stays on the facts panel.");
    expect(scored?.explanation).not.toBe(scored?.modelComparison);
    const missing = JSON.parse(raw) as { evaluations: Array<Record<string, unknown>> };
    delete missing.evaluations[1]!.assessment;
    expect(scoreTopics(topics, JSON.stringify(missing))).toBeNull();
  });

  it("rejects an assessment that names a different topic as the winner", () => {
    const raw = JSON.stringify({
      evaluations: [
        row("01", { curiosity: 2, audience: 2, engagement: 2, novelty: 2, value: 2, brand: 2 }, true),
        row("02", { curiosity: 5, audience: 4, engagement: 3, novelty: 4, value: 4, brand: 4 }, true, "01 is the strongest topic and should be recommended."),
        row("03", { curiosity: 3, audience: 3, engagement: 3, novelty: 3, value: 3, brand: 3 }, true),
      ],
      comparison: "01 is the strongest topic and should be recommended.",
    });
    expect(scoreTopics(topics, raw)).toBeNull();
  });

  it("keeps a comparison that disagrees when the winner's own assessment does not", () => {
    const raw = JSON.stringify({
      evaluations: [
        row("01", { curiosity: 2, audience: 2, engagement: 2, novelty: 2, value: 2, brand: 2 }, true, "A familiar price question."),
        row("02", { curiosity: 5, audience: 4, engagement: 3, novelty: 4, value: 4, brand: 4 }, true, "This one stays on what the facts panel adds."),
        row("03", { curiosity: 3, audience: 3, engagement: 3, novelty: 3, value: 3, brand: 3 }, true),
      ],
      comparison: "01 is the strongest topic and should be recommended.",
    });
    const scored = scoreTopics(topics, raw);
    expect(scored?.recommendedId).toBe("02");
    expect(scored?.explanation).toBe("This one stays on what the facts panel adds.");
    expect(scored?.modelComparison).toMatch(/01 is the strongest/);
  });

  it("builds the no-winner line without the comparison", () => {
    const rows: TopicScore[] = topics.map((topic, i) => ({
      id: (["01", "02", "03"] as const)[i]!,
      topic,
      evaluated: true,
      scores: { curiosity: 1, audience: 1, engagement: 1, novelty: 1, value: 1, brand: 1 },
      overall: 20,
      eligible: false,
      credibilityNote: "Unsupported.",
      assessment: "This line is not eligible.",
      notes: { curiosity: "c", audience: "a", engagement: "e", novelty: "n", value: "v", brand: "b" },
    }));
    expect(explanationFor(rows, null)).toContain("None of the three titles qualified.");
  });
});

describe("topic evaluation execution", () => {
  useTempLibrary();

  const sheet = JSON.stringify({
    evaluations: [
      row("01", { curiosity: 3, audience: 3, engagement: 3, novelty: 3, value: 3, brand: 3 }, true),
      row("02", { curiosity: 4, audience: 4, engagement: 4, novelty: 3, value: 3, brand: 3 }, true),
      row("03", { curiosity: 2, audience: 2, engagement: 2, novelty: 2, value: 2, brand: 2 }, true),
    ],
    comparison: "02 is the clearer question.",
  });

  it("fingerprints the system message that was sent", async () => {
    let system = "";
    const result = await evaluateTopics({
      idea: "Vitamin D supplements.",
      brandName: "Zynava",
      brandId: "zynava",
      brandIdentityText: "Name: Zynava",
      topics,
      chat: async (sent) => {
        system = sent;
        return sheet;
      },
    });
    expect(result.source).toBe("model");
    expect(result.protocolSha256).toBe(sha256(system));
    expect(result.protocolSha256).toHaveLength(64);
    expect(system).toContain("You judge the story first, then the three titles");
    expect(system).toContain("Awaiting verification");
    expect(system).toContain("Judge the story before the titles");
    expect(system).toContain("curiosity");
    expect(result.topics.map((topic) => topic.topic)).toEqual([...topics]);
  });

  it("keeps the original topics and does not invent zero scores when the sheet is invalid", async () => {
    const result = await evaluateTopics({
      idea: "Vitamin D supplements.",
      brandName: "Zynava",
      brandId: "zynava",
      brandIdentityText: "",
      topics,
      chat: async () => "not a score sheet",
    });
    expect(result.source).toBe("error");
    expect(result.reason).toBe("invalid");
    expect(result.recommendedId).toBeNull();
    expect(result.topics.map((topic) => topic.topic)).toEqual([...topics]);
    expect(result.topics.every((topic) => topic.evaluated === false && topic.scores === null && topic.overall === null)).toBe(true);
  });

  it("reports a budget refusal instead of an unreachable model", async () => {
    const result = await evaluateTopics({
      idea: "Vitamin D supplements.",
      brandName: "Zynava",
      brandId: "zynava",
      brandIdentityText: "",
      topics,
      chat: async () => {
        throw new StudioError("validation", "This topicEval call could cost up to $1.20, over the $1.00 limit.");
      },
    });
    expect(result.reason).toBe("budget");
    expect(result.note).toMatch(/could cost/);
    expect(result.note).not.toMatch(/could not be reached/);
    expect(result.topics[0]?.topic).toBe(topics[0]);
    expect(result.topics[0]?.scores).toBeNull();
  });

  it("passes the whole story to Sol as unverified guidance", async () => {
    const story = `${"A shopper compares two bottles that make the same promise. ".repeat(12)}The late payoff stays in the message.`;
    const brief = await assembleEvalBrief({
      idea: story,
      brandName: "Zynava",
      brandId: "zynava",
      brandIdentityText: "",
      topics,
    });
    expect(brief.user).toContain("STORY (the narrative being judged");
    expect(brief.user).toContain("The late payoff stays in the message.");
    expect(brief.user).not.toContain("SOURCE MATERIAL");
    expect(brief.system).toContain("reason to keep watching");
    expect(brief.system).toContain("An interesting fact is not automatically an interesting story");
    expect(brief.system).toContain("supplement mention is not required");
    expect(brief.system).toContain("Usefulness belongs under value");
    expect(brief.system).not.toContain("repeat or use in a conversation");
    expect(brief.system).toContain("Creative weakness");
    expect(brief.system).toContain("Factual credibility");
    expect(brief.system).toContain("Set `eligible` to false");
    expect(brief.system).toContain("curiosity (20%)");
    expect(brief.system).toContain("engagement (15%)");
    expect(brief.system).toContain("brand (25%)");
    expect(brief.user).toContain(story);
  });

  it("names a knowledge failure when the protocol cannot be read", () => {
    const failure = classifyCreativeFailure(new StudioError("validation", "The topic evaluation protocol is missing: docs/reference/12-topic-evaluation.md"));
    expect(failure.reason).toBe("knowledge");
    expect(failure.note).toMatch(/protocol is missing/);
  });
});
