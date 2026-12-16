/**
 * Research cost tracking.
 * Purpose: remember what one run has reserved in this process, then drop a step's slice once the ledger records it.
 * Inputs: project id and the estimated cost of the next step.
 * Outputs: a release function. Calling it with a number drops that slice. Calling it with nothing drops the rest.
 * Dependencies: the ledger and the token price table. No new account.
 * Side effects: an in-memory map for this Node process. The ledger file is only read.
 * Consumers: research.ts. Tests call the hold directly.
 * Must not: refuse a run because of a dollar total, add a provider charge on top of the slice that already reserved it, or lock another process.
 * Tests: research.test.ts.
 *
 * A dev server and `npm start` are two processes. Each has its own map. The ledger is the spending record.
 */
import { ledgerTotals } from "@/lib/cost/ledger";
import { estimateTokens, worstCase, type ModelPrice } from "@/lib/cost/pricing";
import { JOB_LIMITS } from "@/lib/director/llm";
import { researchMessages, searchQuestionMessages } from "./brief";
import type { ResearchContext } from "./context";
import { researchInputs } from "./context";

export const SEARCH_USD = 0.008;
export const EXTRACT_USD = 0.008;
const TASKS = ["research-search", "research-extract", "briefSynth"];
const EXCERPT_PAD = 4 * 16_000 + 2_000;

/** Planning and the follow-up decision reason before they answer. Reasoning tokens count against this cap. */
export const QUESTION_OUTPUT_TOKENS = 2_000;
export const FOLLOW_OUTPUT_TOKENS = 1_500;
export const READING_OUTPUT_TOKENS = 1_500;
/** Effort for planning and the follow-up decision when their own settings are unset. Synthesis has its own setting. */
export const RESEARCH_STEP_EFFORT = "medium" as const;

const held = new Map<string, number>();

/** Remember `nextUsd` for this process so a ledger row can replace that slice. Spending does not stop the run. */
export function holdResearchBudget(projectId: string, _spentUsd: number, nextUsd: number): (part?: number) => void {
  const pending = held.get(projectId) ?? 0;
  held.set(projectId, pending + nextUsd);
  let remaining = nextUsd;
  return (part?: number) => {
    const drop = part === undefined ? remaining : Math.min(remaining, Math.max(0, part));
    remaining -= drop;
    held.set(projectId, Math.max(0, (held.get(projectId) ?? 0) - drop));
  };
}

export function researchHoldUsd(projectId: string): number {
  return held.get(projectId) ?? 0;
}

export async function researchSpent(projectId: string): Promise<number> {
  const totals = await ledgerTotals({ projectId });
  return TASKS.reduce((n, task) => n + (totals.byTask[task]?.usd ?? 0), 0);
}

/** Question and synthesis both use the briefSynth price. Searches and the extract are flat credits. */
export function questionReserveUsd(price: ModelPrice, questionInputTokens: number): number {
  return worstCase(price, questionInputTokens, QUESTION_OUTPUT_TOKENS);
}

export function followReserveUsd(price: ModelPrice, followInputTokens: number): number {
  return worstCase(price, followInputTokens, FOLLOW_OUTPUT_TOKENS);
}

export function briefReserveUsd(price: ModelPrice, briefInputTokens: number): number {
  return worstCase(price, briefInputTokens, JOB_LIMITS.briefSynth.maxOutputTokens);
}

/** The editorial review of the first draft is on unless STUDIO_DIRECTOR_BRIEF_REVIEW=off. */
export function briefReviewEnabled(): boolean {
  return (process.env.STUDIO_DIRECTOR_BRIEF_REVIEW ?? "").trim().toLowerCase() !== "off";
}

/** The review reads the draft beside the same pages, so its input is the brief input plus the draft. */
export function reviewReserveUsd(price: ModelPrice, briefInputTokens: number): number {
  return worstCase(price, briefInputTokens + JOB_LIMITS.briefSynth.maxOutputTokens, JOB_LIMITS.briefSynth.maxOutputTokens);
}

export function researchOperationUsd(price: ModelPrice, questionInputTokens: number, briefInputTokens: number): number {
  return questionReserveUsd(price, questionInputTokens) + SEARCH_USD * 2 + EXTRACT_USD + briefReserveUsd(price, briefInputTokens)
    + (briefReviewEnabled() ? reviewReserveUsd(price, briefInputTokens) : 0);
}

/** Token counts from the snapshot. The brief count includes room for four page excerpts. */
export function researchInputTokens(ctx: ResearchContext): { questionIn: number; briefIn: number } {
  const shared = researchInputs(ctx);
  const questions = searchQuestionMessages({ instructions: ctx.searchPrompt, ...shared });
  const brief = researchMessages({ protocol: ctx.protocol, sources: [], ...shared });
  return {
    questionIn: estimateTokens(questions.system) + estimateTokens(questions.user),
    briefIn: estimateTokens(brief.system) + estimateTokens(brief.user) + estimateTokens("x".repeat(EXCERPT_PAD)),
  };
}

/**
 * Run one provider step. If the ledger grew, the in-memory slice for that step is dropped
 * so the ledger row is the only record of it. A mock that writes nothing keeps the slice.
 */
export async function settleSlice<T>(projectId: string, release: (part?: number) => void, reservedUsd: number, run: () => Promise<T>): Promise<T> {
  const before = await researchSpent(projectId);
  try {
    return await run();
  } finally {
    const after = await researchSpent(projectId);
    if (after > before + 1e-9) release(reservedUsd);
  }
}

