import { describe, expect, it, vi } from "vitest";
import { openAiStructured } from "@/lib/cost/providers";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { applyEvidence, BriefSchema, creativeResponseSchema, CreativeSchema } from "./contract";

const key = "OPENAI_API_KEY";

describe("structured brief output", () => {
  useTempLibrary();

  it("asks for high effort once and does not invent attribution on an older brief", async () => {
    const previous = process.env[key];
    process.env[key] = "test-key-not-real";
    const schema = creativeResponseSchema();
    const claimSchema = (schema.properties as { claims: { items: { properties: Record<string, unknown>; required: string[] } } }).claims.items;
    expect(claimSchema.properties.line).toBeUndefined();
    expect(claimSchema.required).toContain("attribution");
    expect(claimSchema.required).toContain("conflictsWith");
    expect((schema as { additionalProperties: boolean }).additionalProperties).toBe(false);
    let calls = 0;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      calls += 1;
      const body = JSON.parse(String(init?.body)) as { reasoning: { effort: string }; text: { format: { strict: boolean; schema: { properties: { claims: { items: { properties: Record<string, unknown> } } } } } } };
      expect(body.reasoning.effort).toBe("high");
      expect(body.text.format.strict).toBe(true);
      expect(body.text.format.schema.properties.claims.items.properties.line).toBeUndefined();
      return new Response(JSON.stringify({ output_text: "not json", usage: { input_tokens: 4, output_tokens: 3, output_tokens_details: { reasoning_tokens: 2 } } }), { status: 200 });
    });
    await expect(openAiStructured({
      scope: { projectId: "structured-brief" },
      task: "briefSynth",
      model: "gpt-6.2-sol",
      instructions: "protocol",
      text: "sources",
      maxOutputTokens: 12_000,
      effort: "high",
      schema,
      name: "master_content_brief",
    }, fetchMock as unknown as typeof fetch)).rejects.toThrow(/not JSON/);
    expect(calls).toBe(1);
    const legacy = BriefSchema.safeParse({
      schema: "studio.masterBrief.v1",
      status: "pending_review",
      note: "",
      decisionId: "d",
      topic: "t",
      originalTopic: "t",
      lunaTopics: [],
      solRecommendedId: null,
      selectedDiffersFromRecommendation: false,
      protocolSha256: "",
      queries: ["", ""],
      sources: [],
      centralMessage: "m",
      audience: "a",
      whyTheyCare: "w",
      discoveries: [],
      questions: [],
      opportunities: [],
      comparisons: [],
      before: "b",
      after: "a",
      engagement: [],
      claims: [{ id: "C1", text: "A stored sentence.", sourceId: "S1", quote: "", quoteMatched: false, support: "unsupported" }],
      limits: [],
      disclaimer: "",
      restrictions: "",
      topicReviewRequired: false,
      approval: null,
    });
    expect(legacy.success).toBe(true);
    if (legacy.success) expect(legacy.data.claims[0]?.attribution).toBeUndefined();
    const parsed = CreativeSchema.parse({
      centralMessage: "m",
      audience: "a",
      whyTheyCare: "w",
      discoveries: [],
      questions: [],
      opportunities: [],
      comparisons: [],
      before: "b",
      after: "c",
      engagement: [],
      claims: [{ id: "C1", text: "A sentence with a qualification.", attribution: "", sourceId: "S1", quote: "A sentence with a qualification.", support: "direct", conflictsWith: [] }],
      limits: [],
      topicReviewRequired: false,
    });
    const checked = applyEvidence(parsed, []);
    expect(checked.claims[0]?.attribution).toBeUndefined();
    expect(checked.claims[0]?.support).toBe("unsupported");
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  });
});
