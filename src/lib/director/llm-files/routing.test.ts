import { afterEach, describe, expect, it, vi } from "vitest";
import * as providers from "@/lib/cost/providers";
import { briefFollowEffortOverride, briefPlanningEffortOverride, briefSynthesisEffortOverride, chatFor, DIRECTOR_JOBS, directorJobModels, directorLlm, JOB_LIMITS, modelForJob, type DirectorJob } from "./routing";

const ENV_KEYS = ["STUDIO_OPENAI_ENABLED", "OPENAI_API_KEY", "STUDIO_DIRECTOR_TOPICS_MODEL", "STUDIO_DIRECTOR_BRIEF_EFFORT", "STUDIO_DIRECTOR_BRIEF_PLAN_EFFORT", "STUDIO_DIRECTOR_BRIEF_FOLLOW_EFFORT", "STUDIO_DIRECTOR_BRIEF_MODEL"] as const;
const saved: Record<string, string | undefined> = {};

function stubEnv(values: Record<string, string | undefined>) {
  for (const k of ENV_KEYS) {
    if (!(k in saved)) saved[k] = process.env[k];
  }
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const k of ENV_KEYS) {
    if (k in saved) {
      const v = saved[k];
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
      delete saved[k];
    }
  }
});

describe("director routing", () => {
  it("defines limits, defaults, and env for every registered director job", () => {
    for (const job of DIRECTOR_JOBS) {
      expect(JOB_LIMITS[job as DirectorJob], `${job} limits`).toBeDefined();
      expect(JOB_LIMITS[job as DirectorJob]!.maxOutputTokens).toBeGreaterThan(0);
      expect(modelForJob(job as DirectorJob), `${job} default model`).toBeTruthy();
      expect(directorJobModels("openai")[job as DirectorJob], `${job} resolved model`).toBeTruthy();
    }
  });

  it("routes topicInspire through chatFor with 2,000 output tokens and topics model env", async () => {
    stubEnv({
      STUDIO_OPENAI_ENABLED: "true",
      OPENAI_API_KEY: "test-key-not-real",
      STUDIO_DIRECTOR_TOPICS_MODEL: "gpt-6.2-astra",
    });
    expect(JOB_LIMITS.topicInspire).toEqual({ maxOutputTokens: 2_000, effort: "low" });
    expect(modelForJob("topicInspire")).toBe("gpt-6.2-astra");
    const llm = directorLlm("topicInspire");
    expect(llm?.model).toBe("gpt-6.2-astra");
    const spy = vi.spyOn(providers, "openAiResponse").mockResolvedValue({
      text: '{"direction":"Why morning routines reveal what protein labels never explain about digestion."}',
      usage: null,
    });
    const ask = chatFor(llm!, "topicInspire", { studio: "topicInspire" });
    const raw = await ask("system", "user");
    expect(raw).toContain("direction");
    expect(spy.mock.calls[0]?.[0]).toMatchObject({
      task: "topicInspire",
      model: "gpt-6.2-astra",
      maxOutputTokens: 2_000,
      effort: "low",
      scope: { studio: "topicInspire" },
    });
  });

  it("sends a synthesis effort override without changing other jobs or the question cap", async () => {
    stubEnv({ STUDIO_OPENAI_ENABLED: "true", OPENAI_API_KEY: "test-key-not-real", STUDIO_DIRECTOR_BRIEF_EFFORT: "high" });
    expect(briefSynthesisEffortOverride()).toBe("high");
    expect(JOB_LIMITS.topics.effort).toBe("low");
    expect(JOB_LIMITS.topicEval.effort).toBe("low");
    expect(JOB_LIMITS.writer.effort).toBe("medium");
    expect(JOB_LIMITS.briefSynth.effort).toBe("low");
    const llm = { provider: "openai" as const, model: "gpt-6.2-sol" };
    const spy = vi.spyOn(providers, "openAiResponse").mockResolvedValue({ text: "{}", usage: null });
    await chatFor(llm, "briefSynth", { studio: "briefSynth" }, undefined, { effort: briefSynthesisEffortOverride() })("system", "user");
    await chatFor(llm, "briefSynth", { studio: "briefSynth" }, undefined, { maxOutputTokens: 500 })("system", "user");
    await chatFor(llm, "writer", { studio: "director" })("system", "user");
    await chatFor(llm, "topics", { studio: "topics" })("system", "user");
    expect(spy.mock.calls[0]?.[0]).toMatchObject({ task: "briefSynth", model: "gpt-6.2-sol", effort: "high", maxOutputTokens: 12_000 });
    expect(spy.mock.calls[1]?.[0]).toMatchObject({ task: "briefSynth", effort: "low", maxOutputTokens: 500 });
    expect(spy.mock.calls[2]?.[0]).toMatchObject({ task: "writer", effort: "medium" });
    expect(spy.mock.calls[3]?.[0]).toMatchObject({ task: "topics", effort: "low" });
  });

  it("refuses an unsupported brief effort and refuses to drop effort on Gemini", () => {
    stubEnv({ STUDIO_DIRECTOR_BRIEF_EFFORT: "max" });
    expect(() => briefSynthesisEffortOverride()).toThrow(/must be low, medium, or high/);
    stubEnv({ STUDIO_DIRECTOR_BRIEF_EFFORT: "" });
    expect(briefSynthesisEffortOverride()).toBeUndefined();
    const gemini = { provider: "gemini" as const, model: "gemini-3.5-flash-lite" };
    expect(() => chatFor(gemini, "briefSynth", { studio: "briefSynth" }, undefined, { effort: "high" })).toThrow(/does not accept it/);
  });

  it("sets planning and follow-up effort without changing synthesis or other jobs", async () => {
    stubEnv({
      STUDIO_OPENAI_ENABLED: "true",
      OPENAI_API_KEY: "test-key-not-real",
      STUDIO_DIRECTOR_BRIEF_EFFORT: "high",
      STUDIO_DIRECTOR_BRIEF_PLAN_EFFORT: "medium",
      STUDIO_DIRECTOR_BRIEF_FOLLOW_EFFORT: "medium",
    });
    expect(briefSynthesisEffortOverride()).toBe("high");
    expect(briefPlanningEffortOverride()).toBe("medium");
    expect(briefFollowEffortOverride()).toBe("medium");
    expect(JOB_LIMITS.writer.effort).toBe("medium");
    expect(JOB_LIMITS.topics.effort).toBe("low");
    const llm = { provider: "openai" as const, model: "gpt-6.2-sol" };
    const spy = vi.spyOn(providers, "openAiResponse").mockResolvedValue({ text: "{}", usage: { inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, reasoningTokens: 0 } });
    await chatFor(llm, "briefSynth", { studio: "briefSynth" }, undefined, { maxOutputTokens: 500, effort: briefPlanningEffortOverride() })("system", "user");
    await chatFor(llm, "briefSynth", { studio: "briefSynth" }, undefined, { maxOutputTokens: 400, effort: briefFollowEffortOverride() })("system", "user");
    await chatFor(llm, "writer", { studio: "director" })("system", "user");
    expect(spy.mock.calls[0]?.[0]).toMatchObject({ task: "briefSynth", effort: "medium", maxOutputTokens: 500 });
    expect(spy.mock.calls[1]?.[0]).toMatchObject({ task: "briefSynth", effort: "medium", maxOutputTokens: 400 });
    expect(spy.mock.calls[2]?.[0]).toMatchObject({ task: "writer", effort: "medium" });
    stubEnv({ STUDIO_DIRECTOR_BRIEF_PLAN_EFFORT: "max" });
    expect(() => briefPlanningEffortOverride()).toThrow(/STUDIO_DIRECTOR_BRIEF_PLAN_EFFORT/);
  });
});