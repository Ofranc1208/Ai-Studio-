/**
 * Public entry for Director model calls. Callers import this file.
 *
 * llm-files/routing.ts chooses the model for a job and returns chatFor, which
 * sends that job through the existing budget guard. It does not assemble prompts.
 * llm-files/story.ts owns the writer prompt, the red-team rubric, and A1
 * generateDirector: one writer call, then scoring, and at most one rewrite.
 * It does not choose providers.
 *
 * Per-job models (OpenAI): writer = gpt-6.1-terra; scoring, topics, brand
 * extraction and actor ranking = gpt-6-luna; YouTube headlines and topic
 * evaluation = gpt-6.2-sol. Each of those can be overridden by its
 * STUDIO_DIRECTOR_*_MODEL variable. The Master Brief is gpt-6-luna and does not
 * read STUDIO_DIRECTOR_BRIEF_MODEL or a Gemini fallback. The YouTube Shorts
 * Content Brief and spoken story are gpt-6.3-astra and do not read
 * STUDIO_DIRECTOR_SHORTS_MODEL. Visual and motion stay on gpt-6-luna. Gemini
 * fallback for the other jobs, when that path is enabled, is gemini-3.5-flash-lite.
 *
 * Benchmark arm A1 stays one writer call plus scoring so it can be compared
 * with the modular tasks (arm B, src/lib/intelligence). Do not split it.
 * Troubleshooting: a missing key fails in directorLlm (null) or generateDirector
 * (validation). A budget refusal comes from src/lib/cost, not from this folder.
 * Tests: llm.test.ts, profiles.test.ts, harness.test.ts.
 */
export type { Chat, DirectorJob, DirectorLlm } from "./llm-files/routing";
export {
  BRIEF_FOLLOW_EFFORT,
  BRIEF_MODEL,
  SHORTS_BRIEF_MAX_USD,
  SHORTS_BRIEF_MODEL,
  BRIEF_PLANNING_EFFORT,
  BRIEF_READING_EFFORT,
  BRIEF_SYNTHESIS_EFFORT,
  DEFAULT_GEMINI_MODEL,
  DIRECTOR_JOBS,
  JOB_LIMITS,
  briefFollowEffortOverride,
  briefPlanningEffortOverride,
  briefSynthesisEffortOverride,
  chatFor,
  directorJobModels,
  directorLlm,
  modelForJob,
} from "./llm-files/routing";
export type { DirectorDraft, DirectorTarget, Scores } from "./llm-files/story";
export {
  directorPrompt,
  extractBlocks,
  generateDirector,
  parseScores,
  scoreSystem,
  writerPack,
  writerSystemPrompt,
} from "./llm-files/story";
