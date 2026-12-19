/**
 * Model routing for Director jobs.
 * Purpose: choose the model for a job and return a budget-guarded chat function.
 * Inputs: job name, provider, ledger scope, optional usage callback.
 * Outputs: model id, DirectorLlm, or Chat.
 * Dependencies: cost/providers.ts (openAiResponse, geminiGenerate), openai enablement. No pricing math here.
 * Side effects: chatFor records one ledger row per call through the existing guard.
 * Consumers: llm.ts (public entry), story.ts (A1), research.ts (briefSynth).
 * Must not: assemble creative prompts or parse replies. A new job needs its own protocol and limits.
 * Tests: llm.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { geminiGenerate, openAiResponse, type Effort } from "@/lib/cost/providers";
import type { Scope } from "@/lib/cost/ledger";
import type { Usage } from "@/lib/cost/pricing";
import { isOpenAiEnabled } from "@/lib/openai";

export type DirectorJob = "writer" | "scoring" | "topics" | "topicInspire" | "brand" | "actors" | "headlines" | "topicEval" | "briefSynth" | "researchAssign" | "shortsBrief" | "shortsStory" | "shortsVisual" | "shortsMotion" | "shortsProduction";
export type DirectorLlm = { provider: "openai" | "gemini"; model: string };
export type Chat = (system: string, user: string) => Promise<string>;

/** Every DirectorJob that may call chatFor — must stay aligned with JOB_LIMITS, OPENAI_DEFAULTS, and OPENAI_ENV. */
export const DIRECTOR_JOBS: DirectorJob[] = [
  "writer",
  "scoring",
  "topics",
  "topicInspire",
  "brand",
  "actors",
  "headlines",
  "topicEval",
  "briefSynth",
  "researchAssign",
  "shortsBrief",
  "shortsStory",
  "shortsVisual",
  "shortsMotion",
  "shortsProduction",
];

const OPENAI_DEFAULTS: Record<DirectorJob, string> = {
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
};

const OPENAI_ENV: Record<DirectorJob, string> = {
  writer: "STUDIO_DIRECTOR_MODEL",
  scoring: "STUDIO_DIRECTOR_SCORE_MODEL",
  topics: "STUDIO_DIRECTOR_TOPICS_MODEL",
  topicInspire: "STUDIO_DIRECTOR_TOPICS_MODEL",
  brand: "STUDIO_DIRECTOR_BRAND_MODEL",
  actors: "STUDIO_DIRECTOR_ACTORS_MODEL",
  headlines: "STUDIO_DIRECTOR_HEADLINES_MODEL",
  topicEval: "STUDIO_DIRECTOR_TOPIC_EVAL_MODEL",
  briefSynth: "STUDIO_DIRECTOR_BRIEF_MODEL",
  researchAssign: "STUDIO_DIRECTOR_RESEARCH_ASSIGN_MODEL",
  shortsBrief: "STUDIO_DIRECTOR_SHORTS_MODEL",
  shortsStory: "STUDIO_DIRECTOR_SHORTS_MODEL",
  shortsVisual: "STUDIO_DIRECTOR_SHORTS_MODEL",
  shortsMotion: "STUDIO_DIRECTOR_SHORTS_MODEL",
  shortsProduction: "STUDIO_DIRECTOR_SHORTS_MODEL",
};

/** Output cap (reasoning included) and reasoning effort per job: the cap is also the budget reservation. */
export const JOB_LIMITS: Record<DirectorJob, { maxOutputTokens: number; effort: Effort }> = {
  writer: { maxOutputTokens: 32_000, effort: "medium" },
  scoring: { maxOutputTokens: 6_000, effort: "low" },
  topics: { maxOutputTokens: 6_000, effort: "low" },
  topicInspire: { maxOutputTokens: 2_000, effort: "low" },
  brand: { maxOutputTokens: 6_000, effort: "low" },
  actors: { maxOutputTokens: 6_000, effort: "low" },
  headlines: { maxOutputTokens: 2_000, effort: "low" },
  topicEval: { maxOutputTokens: 4_000, effort: "low" },
  // Synthesis reasons at medium. Planning, reading, and follow-up pass low explicitly.
  briefSynth: { maxOutputTokens: 12_000, effort: "medium" },
  researchAssign: { maxOutputTokens: 12_000, effort: "low" },
  shortsBrief: { maxOutputTokens: 4_000, effort: "medium" },
  shortsStory: { maxOutputTokens: 4_000, effort: "medium" },
  shortsVisual: { maxOutputTokens: 4_000, effort: "medium" },
  shortsMotion: { maxOutputTokens: 4_000, effort: "low" },
  shortsProduction: { maxOutputTokens: 8_000, effort: "medium" },
};

const SHORTS_LUNA_JOBS = new Set<DirectorJob>(["shortsMotion"]);
const SHORTS_LUNA_MODEL = "gpt-6-luna";

function pinnedModel(job: DirectorJob): string | null {
  if (job === "briefSynth") return BRIEF_MODEL;
  if (job === "shortsBrief" || job === "shortsStory" || job === "shortsVisual" || job === "shortsProduction") return SHORTS_BRIEF_MODEL;
  if (isShortsLunaJob(job)) return SHORTS_LUNA_MODEL;
  return null;
}

export function isShortsLunaJob(job: DirectorJob): boolean {
  return SHORTS_LUNA_JOBS.has(job);
}

for (const job of DIRECTOR_JOBS) {
  if (!JOB_LIMITS[job] || !OPENAI_DEFAULTS[job] || !OPENAI_ENV[job]) {
    throw new Error(`Director routing incomplete for job "${job}". Add defaults, env, and JOB_LIMITS together.`);
  }
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/** The Master Brief model. STUDIO_DIRECTOR_BRIEF_MODEL is not read. */
export const BRIEF_MODEL = "gpt-6-luna";
/** The YouTube Shorts Content Brief model. STUDIO_DIRECTOR_SHORTS_MODEL is not read. */
export const SHORTS_BRIEF_MODEL = "gpt-6.3-astra";
export const SHORTS_BRIEF_MAX_USD = 0.5;

/** Planning, source reading, and follow-up. Environment effort settings are not read. */
export const BRIEF_PLANNING_EFFORT = "low" as const;
export const BRIEF_READING_EFFORT = "low" as const;
export const BRIEF_FOLLOW_EFFORT = "low" as const;
/** Synthesis. High effort is not used. */
export const BRIEF_SYNTHESIS_EFFORT = "medium" as const;

export function modelForJob(job: DirectorJob, provider: "openai" | "gemini" = "openai"): string {
  const pinned = pinnedModel(job);
  if (pinned) return pinned;
  if (provider === "gemini") return process.env.STUDIO_DIRECTOR_GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return process.env[OPENAI_ENV[job]]?.trim() || OPENAI_DEFAULTS[job];
}

export function directorJobModels(provider: "openai" | "gemini"): Record<DirectorJob, string> {
  return {
    writer: modelForJob("writer", provider),
    scoring: modelForJob("scoring", provider),
    topics: modelForJob("topics", provider),
    topicInspire: modelForJob("topicInspire", provider),
    brand: modelForJob("brand", provider),
    actors: modelForJob("actors", provider),
    headlines: modelForJob("headlines", provider),
    topicEval: modelForJob("topicEval", provider),
    briefSynth: modelForJob("briefSynth", provider),
    researchAssign: modelForJob("researchAssign", provider),
    shortsBrief: modelForJob("shortsBrief", provider),
    shortsStory: modelForJob("shortsStory", provider),
    shortsVisual: modelForJob("shortsVisual", provider),
    shortsMotion: modelForJob("shortsMotion", provider),
    shortsProduction: modelForJob("shortsProduction", provider),
  };
}

export function directorLlm(job: DirectorJob = "writer"): DirectorLlm | null {
  const pinned = pinnedModel(job);
  if (pinned) {
    if (!isOpenAiEnabled()) return null;
    return { provider: "openai", model: pinned };
  }
  if (isOpenAiEnabled()) return { provider: "openai", model: modelForJob(job, "openai") };
  if (process.env.STUDIO_GEMINI_ENABLED === "true" && process.env.GEMINI_API_KEY) {
    return { provider: "gemini", model: modelForJob(job, "gemini") };
  }
  return null;
}

/** Synthesis effort. STUDIO_DIRECTOR_BRIEF_EFFORT is not read. */
export function briefSynthesisEffortOverride(): Effort {
  return BRIEF_SYNTHESIS_EFFORT;
}

/** Research-question effort. STUDIO_DIRECTOR_BRIEF_PLAN_EFFORT is not read. */
export function briefPlanningEffortOverride(): Effort {
  return BRIEF_PLANNING_EFFORT;
}

/** Follow-up effort. STUDIO_DIRECTOR_BRIEF_FOLLOW_EFFORT is not read. */
export function briefFollowEffortOverride(): Effort {
  return BRIEF_FOLLOW_EFFORT;
}

/**
 * A chat function for one job. Every call goes through the budget guard under
 * `scope` (the project, or the studio ledger when there is no project yet).
 */
export function chatFor(
  llm: DirectorLlm,
  job: DirectorJob,
  scope: Scope,
  onUsage?: (u: Usage | null) => void,
  limits?: { maxOutputTokens?: number; effort?: Effort },
): Chat {
  const jobLimits = JOB_LIMITS[job];
  if (!jobLimits) {
    throw new StudioError("validation", `Director job "${job}" has no JOB_LIMITS entry. Add limits in llm-files/routing.ts and restart the dev server.`);
  }
  const pinned = pinnedModel(job);
  if (pinned && llm.provider !== "openai") {
    throw new StudioError("validation", job === "shortsBrief"
      ? "The YouTube Shorts content brief uses Astra. No model call was sent."
      : job === "shortsStory"
        ? "The YouTube Shorts spoken story uses Astra. No model call was sent."
        : job === "shortsVisual"
          ? "The YouTube Shorts visual direction uses Astra. No model call was sent."
          : job === "shortsProduction"
            ? "Production Manager preparation uses Astra. No model call was sent."
            : isShortsLunaJob(job)
            ? "YouTube Shorts motion uses Luna. No model call was sent."
            : "The Master Brief uses Luna. No model call was sent.");
  }
  const requested = limits?.maxOutputTokens ?? jobLimits.maxOutputTokens;
  const maxOutputTokens = Math.min(jobLimits.maxOutputTokens, Math.max(1, requested));
  const requestedEffort = limits?.effort ?? jobLimits.effort;
  const effort = pinned && job !== "briefSynth"
    ? jobLimits.effort
    : job === "briefSynth" && requestedEffort === "high"
      ? BRIEF_SYNTHESIS_EFFORT
      : requestedEffort;
  if (limits?.effort && llm.provider !== "openai") {
    throw new StudioError("validation", `Reasoning effort "${limits.effort}" was requested for ${job}, and ${llm.provider} does not accept it. No model call was sent.`);
  }
  const model = pinned ?? llm.model;
  return async (system, user) => {
    const reply = llm.provider === "openai"
      ? await openAiResponse({ scope, task: job, model, instructions: system, text: user, maxOutputTokens, effort })
      : await geminiGenerate({ scope, task: job, model: llm.model, system, user, maxOutputTokens });
    onUsage?.(reply.usage);
    return reply.text;
  };
}
