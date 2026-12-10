import { afterEach, describe, expect, it, vi } from "vitest";
import * as providers from "@/lib/cost/providers";
import { chatFor, DIRECTOR_JOBS, directorJobModels, directorLlm, JOB_LIMITS, modelForJob, type DirectorJob } from "./routing";

const ENV_KEYS = ["STUDIO_OPENAI_ENABLED", "OPENAI_API_KEY", "STUDIO_DIRECTOR_TOPICS_MODEL"] as const;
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
});