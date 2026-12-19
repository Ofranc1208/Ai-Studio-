import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_GEMINI_MODEL,
  directorLlm,
  directorJobModels,
  extractBlocks,
  generateDirector,
  modelForJob,
  parseScores,
  writerSystemPrompt,
} from "./llm";

const BLOCKS = (title: string) => `BEGIN STUDIO BLOCKS\n\nPROJECT\nID: llm-test\nTITLE: ${title}\nDURATION: 2\n\nSHOT 1: s01\nTECHNIQUE: still-motion\nDURATION: 2\nIMAGE PROMPT\nA window.\n\nEND STUDIO BLOCKS`;

const ENV_KEYS = [
  "STUDIO_OPENAI_ENABLED",
  "OPENAI_API_KEY",
  "STUDIO_DIRECTOR_MODEL",
  "STUDIO_DIRECTOR_SCORE_MODEL",
  "STUDIO_DIRECTOR_TOPICS_MODEL",
  "STUDIO_DIRECTOR_BRAND_MODEL",
  "STUDIO_DIRECTOR_ACTORS_MODEL",
  "STUDIO_DIRECTOR_HEADLINES_MODEL",
  "STUDIO_DIRECTOR_TOPIC_EVAL_MODEL",
  "STUDIO_GEMINI_ENABLED",
  "GEMINI_API_KEY",
  "STUDIO_DIRECTOR_GEMINI_MODEL",
] as const;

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
  for (const k of ENV_KEYS) {
    if (k in saved) {
      const v = saved[k];
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
      delete saved[k];
    }
  }
});

describe("Director LLM draft", () => {
  it("extracts blocks and scores", () => {
    expect(extractBlocks(`chat\n${BLOCKS("A")}\nmore`)).toBe(BLOCKS("A"));
    expect(parseScores('```json\n{"scores":{"hook":80},"total":82,"criticalFailures":[],"fixes":["x"]}\n```')?.total).toBe(82);
    expect(parseScores("no json")).toBeNull();
  });

  it("defaults OpenAI jobs to Terra for writing and Luna for small jobs", () => {
    stubEnv({
      STUDIO_OPENAI_ENABLED: "true",
      OPENAI_API_KEY: "test-key-not-real",
      STUDIO_DIRECTOR_MODEL: undefined,
      STUDIO_DIRECTOR_SCORE_MODEL: undefined,
      STUDIO_DIRECTOR_TOPICS_MODEL: undefined,
      STUDIO_DIRECTOR_BRAND_MODEL: undefined,
      STUDIO_DIRECTOR_ACTORS_MODEL: undefined,
      STUDIO_DIRECTOR_HEADLINES_MODEL: undefined,
      STUDIO_DIRECTOR_TOPIC_EVAL_MODEL: undefined,
      STUDIO_GEMINI_ENABLED: undefined,
      GEMINI_API_KEY: undefined,
    });
    expect(directorLlm()?.model).toBe("gpt-6.1-terra");
    expect(directorLlm("writer")?.model).toBe("gpt-6.1-terra");
    expect(directorLlm("scoring")?.model).toBe("gpt-6-luna");
    expect(directorLlm("topics")?.model).toBe("gpt-6-luna");
    expect(directorLlm("topicInspire")?.model).toBe("gpt-6-luna");
    expect(directorLlm("brand")?.model).toBe("gpt-6-luna");
    expect(directorLlm("actors")?.model).toBe("gpt-6-luna");
    expect(directorLlm("headlines")?.model).toBe("gpt-6.2-sol");
    expect(directorLlm("topicEval")?.model).toBe("gpt-6.2-sol");
    expect(directorLlm("briefSynth")?.model).toBe("gpt-6-luna");
    expect(directorLlm("shortsBrief")?.model).toBe("gpt-6.3-astra");
    expect(directorLlm("shortsStory")?.model).toBe("gpt-6.3-astra");
    expect(directorLlm("shortsVisual")?.model).toBe("gpt-6.3-astra");
    expect(directorLlm("shortsProduction")?.model).toBe("gpt-6.3-astra");
    expect(directorLlm("shortsMotion")?.model).toBe("gpt-6-luna");
    expect(directorLlm("researchAssign")?.model).toBe("gpt-6.2-sol");
    expect(modelForJob("writer", "gemini")).toBe(DEFAULT_GEMINI_MODEL);
    expect(directorJobModels("openai")).toEqual({
      writer: "gpt-6.1-terra",
      scoring: "gpt-6-luna",
      topics: "gpt-6-luna",
      topicInspire: "gpt-6-luna",
      brand: "gpt-6-luna",
      actors: "gpt-6-luna",
      headlines: "gpt-6.2-sol",
      topicEval: "gpt-6.2-sol",
      briefSynth: "gpt-6-luna",
      researchAssign: "gpt-6.2-sol",
      shortsBrief: "gpt-6.3-astra",
      shortsStory: "gpt-6.3-astra",
      shortsVisual: "gpt-6.3-astra",
      shortsMotion: "gpt-6-luna",
      shortsProduction: "gpt-6.3-astra",
    });
  });

  it("honours per-job env overrides and the Gemini fallback default", () => {
    stubEnv({
      STUDIO_OPENAI_ENABLED: undefined,
      OPENAI_API_KEY: undefined,
      STUDIO_GEMINI_ENABLED: "true",
      GEMINI_API_KEY: "test-key-not-real",
      STUDIO_DIRECTOR_GEMINI_MODEL: undefined,
    });
    expect(directorLlm("writer")).toEqual({ provider: "gemini", model: "gemini-3.5-flash-lite" });
    stubEnv({ STUDIO_DIRECTOR_GEMINI_MODEL: "gemini-4-neon" });
    expect(directorLlm("scoring")?.model).toBe("gemini-4-neon");
  });

  it("loads the writer pack into the writer system prompt", async () => {
    const system = await writerSystemPrompt();
    expect(system).toContain("You are the STUDIO DIRECTOR");
    expect(system).toContain("BEGIN STUDIO BLOCKS");
    expect(system).toMatch(/WRITER PACK/i);
    expect(system).toContain("HARD RULES");
  });

  it("revises once when the score is under 90, then returns parsed text", async () => {
    const replies = [BLOCKS("first"), '{"total":70,"criticalFailures":["presenter cut 4s"],"fixes":["split s01"]}', BLOCKS("second"), '{"total":93,"criticalFailures":[],"fixes":[]}'];
    const users: string[] = [];
    const systems: string[] = [];
    const d = await generateDirector({ subject: "Vitamin D", facts: "" }, async (s, u) => {
      systems.push(s);
      users.push(u);
      return replies.shift()!;
    });
    expect(d.text).toContain("TITLE: second");
    expect(d.rounds.map((r) => r.scores?.total)).toEqual([70, 93]);
    expect(users[2]).toMatch(/presenter cut 4s/);
    expect(d.errors).toEqual([]);
    expect(d.scoreModel).toBeTruthy();
    expect(systems[0]).toMatch(/WRITER PACK|HARD RULES/);
    expect(systems[1]).toMatch(/RED-TEAM reviewer/);
    expect(d.costUsd).toBe(0);
  });
});
