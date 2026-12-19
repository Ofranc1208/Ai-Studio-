import { afterEach, describe, expect, it, vi } from "vitest";
import * as providers from "@/lib/cost/providers";
import { briefFollowEffortOverride, briefPlanningEffortOverride, briefSynthesisEffortOverride, chatFor, DIRECTOR_JOBS, directorJobModels, directorLlm, JOB_LIMITS, modelForJob, type DirectorJob } from "./routing";

const ENV_KEYS = ["STUDIO_OPENAI_ENABLED", "OPENAI_API_KEY", "STUDIO_GEMINI_ENABLED", "GEMINI_API_KEY", "STUDIO_DIRECTOR_TOPICS_MODEL", "STUDIO_DIRECTOR_BRIEF_EFFORT", "STUDIO_DIRECTOR_BRIEF_PLAN_EFFORT", "STUDIO_DIRECTOR_BRIEF_FOLLOW_EFFORT", "STUDIO_DIRECTOR_BRIEF_MODEL", "STUDIO_DIRECTOR_SHORTS_MODEL"] as const;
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

  it("keeps the Master Brief on Luna and ignores a Sol model or high-effort override", async () => {
    stubEnv({
      STUDIO_OPENAI_ENABLED: "true",
      OPENAI_API_KEY: "test-key-not-real",
      STUDIO_DIRECTOR_BRIEF_MODEL: "gpt-6.2-sol",
      STUDIO_DIRECTOR_BRIEF_EFFORT: "high",
      STUDIO_DIRECTOR_BRIEF_PLAN_EFFORT: "high",
      STUDIO_DIRECTOR_BRIEF_FOLLOW_EFFORT: "high",
    });
    expect(modelForJob("briefSynth")).toBe("gpt-6-luna");
    expect(directorLlm("briefSynth")).toEqual({ provider: "openai", model: "gpt-6-luna" });
    expect(directorLlm("researchAssign")?.model).toBe("gpt-6.2-sol");
    expect(briefSynthesisEffortOverride()).toBe("medium");
    expect(briefPlanningEffortOverride()).toBe("low");
    expect(briefFollowEffortOverride()).toBe("low");
    expect(JOB_LIMITS.briefSynth.effort).toBe("medium");
    expect(JOB_LIMITS.topics.effort).toBe("low");
    expect(JOB_LIMITS.writer.effort).toBe("medium");
    const llm = { provider: "openai" as const, model: "gpt-6.2-sol" };
    const spy = vi.spyOn(providers, "openAiResponse").mockResolvedValue({ text: "{}", usage: null });
    await chatFor(llm, "briefSynth", { studio: "briefSynth" }, undefined, { effort: "high" })("system", "user");
    await chatFor(llm, "briefSynth", { studio: "briefSynth" }, undefined, { maxOutputTokens: 500, effort: briefPlanningEffortOverride() })("system", "user");
    await chatFor(llm, "briefSynth", { studio: "briefSynth" }, undefined, { maxOutputTokens: 400, effort: briefFollowEffortOverride() })("system", "user");
    await chatFor(llm, "writer", { studio: "director" })("system", "user");
    await chatFor({ provider: "openai", model: "gpt-6-luna" }, "topics", { studio: "topics" })("system", "user");
    expect(spy.mock.calls[0]?.[0]).toMatchObject({ task: "briefSynth", model: "gpt-6-luna", effort: "medium", maxOutputTokens: 12_000 });
    expect(spy.mock.calls[1]?.[0]).toMatchObject({ task: "briefSynth", model: "gpt-6-luna", effort: "low", maxOutputTokens: 500 });
    expect(spy.mock.calls[2]?.[0]).toMatchObject({ task: "briefSynth", model: "gpt-6-luna", effort: "low", maxOutputTokens: 400 });
    expect(spy.mock.calls[3]?.[0]).toMatchObject({ task: "writer", model: "gpt-6.2-sol", effort: "medium" });
    expect(spy.mock.calls[4]?.[0]).toMatchObject({ task: "topics", model: "gpt-6-luna", effort: "low" });
    expect(() => chatFor({ provider: "gemini", model: "gemini-3.5-flash-lite" }, "briefSynth", { studio: "briefSynth" }, undefined, { effort: "high" })).toThrow(/uses Luna/);
    stubEnv({ STUDIO_OPENAI_ENABLED: undefined, OPENAI_API_KEY: undefined, STUDIO_GEMINI_ENABLED: "true", GEMINI_API_KEY: "test-key-not-real" });
    expect(directorLlm("briefSynth")).toBeNull();
    expect(directorLlm("shortsBrief")).toBeNull();
    expect(directorLlm("writer")?.provider).toBe("gemini");
  });

  it("keeps the YouTube Shorts brief on Astra at medium effort and refuses a Sol or Gemini call", async () => {
    stubEnv({
      STUDIO_OPENAI_ENABLED: "true",
      OPENAI_API_KEY: "test-key-not-real",
      STUDIO_DIRECTOR_SHORTS_MODEL: "gpt-6.2-sol",
    });
    expect(modelForJob("shortsBrief")).toBe("gpt-6.3-astra");
    expect(modelForJob("shortsStory")).toBe("gpt-6.3-astra");
    expect(modelForJob("shortsVisual")).toBe("gpt-6.3-astra");
    expect(modelForJob("shortsMotion")).toBe("gpt-6-luna");
    expect(directorLlm("shortsBrief")).toEqual({ provider: "openai", model: "gpt-6.3-astra" });
    expect(directorLlm("shortsStory")).toEqual({ provider: "openai", model: "gpt-6.3-astra" });
    expect(directorLlm("shortsVisual")).toEqual({ provider: "openai", model: "gpt-6.3-astra" });
    expect(JOB_LIMITS.shortsBrief).toEqual({ maxOutputTokens: 4_000, effort: "medium" });
    expect(JOB_LIMITS.shortsStory).toEqual({ maxOutputTokens: 4_000, effort: "medium" });
    expect(JOB_LIMITS.shortsVisual).toEqual({ maxOutputTokens: 4_000, effort: "medium" });
    expect(JOB_LIMITS.shortsProduction).toEqual({ maxOutputTokens: 8_000, effort: "medium" });
    expect(modelForJob("shortsProduction")).toBe("gpt-6.3-astra");
    const spy = vi.spyOn(providers, "openAiResponse").mockResolvedValue({ text: "{}", usage: null });
    await chatFor({ provider: "openai", model: "gpt-6.2-sol" }, "shortsBrief", { projectId: "shorts" }, undefined, { effort: "high" })("system", "user");
    await chatFor({ provider: "openai", model: "gpt-6.2-sol" }, "shortsStory", { projectId: "shorts" }, undefined, { effort: "high" })("system", "user");
    expect(spy.mock.calls[0]?.[0]).toMatchObject({ task: "shortsBrief", model: "gpt-6.3-astra", effort: "medium", maxOutputTokens: 4_000 });
    expect(spy.mock.calls[1]?.[0]).toMatchObject({ task: "shortsStory", model: "gpt-6.3-astra", effort: "medium", maxOutputTokens: 4_000 });
    expect(() => chatFor({ provider: "gemini", model: "gemini-3.5-flash-lite" }, "shortsBrief", { projectId: "shorts" })).toThrow(/content brief uses Astra/);
    expect(() => chatFor({ provider: "gemini", model: "gemini-3.5-flash-lite" }, "shortsStory", { projectId: "shorts" })).toThrow(/spoken story uses Astra/);
  });
});