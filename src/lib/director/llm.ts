/**
 * Optional Director LLM: SUBJECT + FACTS -> STUDIO BLOCKS, using the prompt in
 * docs/06-production/DIRECTOR_PROMPT.md, docs/reference/WRITER_PACK.md and the
 * project's profile, subject and brand sections from PROFILES.md (profiles.ts), then
 * a separate 0-100 scoring pass (one revision when the total is under 90 or a
 * critical failure is found). Off unless the owner enables a key:
 * STUDIO_OPENAI_ENABLED=true + OPENAI_API_KEY, or STUDIO_GEMINI_ENABLED=true +
 * GEMINI_API_KEY. The output is only text: it goes through the same Preview /
 * Apply as a manual paste. Nothing is sent but the subject, the facts and the
 * prompt (no actor media).
 *
 * Per-job models (OpenAI): writer = gpt-6.1-terra; scoring, red-team, topics,
 * brand extraction and actor ranking = gpt-6-luna; YouTube headlines = gpt-6.2-sol;
 * each can be overridden by its
 * STUDIO_DIRECTOR_*_MODEL variable. Gemini fallback, when that path is enabled,
 * is gemini-3.5-flash-lite. Every call is budget-guarded (src/lib/cost).
 *
 * Benchmark arm A1 (the corrected single pass): kept as one writer call plus scoring so it can be
 * compared fairly with the modular tasks (arm B, src/lib/intelligence). Do not split it.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { geminiGenerate, openAiResponse, type Effort } from "@/lib/cost/providers";
import type { Scope } from "@/lib/cost/ledger";
import { costOf, priceOf, type Usage } from "@/lib/cost/pricing";
import { isOpenAiEnabled } from "@/lib/openai";
import { parseDirector } from "./parse";
import { directorContext, type DirectorContext } from "./profiles";

export type DirectorJob = "writer" | "scoring" | "topics" | "brand" | "actors" | "headlines";
export type DirectorLlm = { provider: "openai" | "gemini"; model: string };
export type Scores = { scores: Record<string, number>; total: number; criticalFailures: string[]; fixes: string[] };
export type DirectorDraft = {
  provider: string;
  model: string;
  scoreModel: string;
  text: string;
  rounds: { scores: Scores | null }[];
  /** Production profile the draft was written for (profiles.ts). */
  profile?: string;
  errors: string[];
  warnings: string[];
  /** Reported token usage per job (null when the provider reported none for some call). */
  usageByJob: { writer: Usage | null; scoring: Usage | null };
  /** Cost of this draft from reported usage; null when any call's usage was unknown (the ledger then charged its reservation). */
  costUsd: number | null;
};

export const DIRECTOR_JOBS: DirectorJob[] = ["writer", "scoring", "topics", "brand", "actors", "headlines"];

const OPENAI_DEFAULTS: Record<DirectorJob, string> = {
  writer: "gpt-6.1-terra",
  scoring: "gpt-6-luna",
  topics: "gpt-6-luna",
  brand: "gpt-6-luna",
  actors: "gpt-6-luna",
  headlines: "gpt-6.2-sol",
};

const OPENAI_ENV: Record<DirectorJob, string> = {
  writer: "STUDIO_DIRECTOR_MODEL",
  scoring: "STUDIO_DIRECTOR_SCORE_MODEL",
  topics: "STUDIO_DIRECTOR_TOPICS_MODEL",
  brand: "STUDIO_DIRECTOR_BRAND_MODEL",
  actors: "STUDIO_DIRECTOR_ACTORS_MODEL",
  headlines: "STUDIO_DIRECTOR_HEADLINES_MODEL",
};

/** Output cap (reasoning included) and reasoning effort per job: the cap is also the budget reservation. */
export const JOB_LIMITS: Record<DirectorJob, { maxOutputTokens: number; effort: Effort }> = {
  writer: { maxOutputTokens: 32_000, effort: "medium" },
  scoring: { maxOutputTokens: 6_000, effort: "low" },
  topics: { maxOutputTokens: 6_000, effort: "low" },
  brand: { maxOutputTokens: 6_000, effort: "low" },
  actors: { maxOutputTokens: 6_000, effort: "low" },
  headlines: { maxOutputTokens: 2_000, effort: "low" },
};

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function modelForJob(job: DirectorJob, provider: "openai" | "gemini" = "openai"): string {
  if (provider === "gemini") return process.env.STUDIO_DIRECTOR_GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return process.env[OPENAI_ENV[job]]?.trim() || OPENAI_DEFAULTS[job];
}

export function directorJobModels(provider: "openai" | "gemini"): Record<DirectorJob, string> {
  return {
    writer: modelForJob("writer", provider),
    scoring: modelForJob("scoring", provider),
    topics: modelForJob("topics", provider),
    brand: modelForJob("brand", provider),
    actors: modelForJob("actors", provider),
    headlines: modelForJob("headlines", provider),
  };
}

export function directorLlm(job: DirectorJob = "writer"): DirectorLlm | null {
  if (isOpenAiEnabled()) return { provider: "openai", model: modelForJob(job, "openai") };
  if (process.env.STUDIO_GEMINI_ENABLED === "true" && process.env.GEMINI_API_KEY) {
    return { provider: "gemini", model: modelForJob(job, "gemini") };
  }
  return null;
}

export async function directorPrompt(): Promise<string> {
  const md = await readFile(path.join(process.cwd(), "docs", "06-production", "DIRECTOR_PROMPT.md"), "utf8");
  const m = md.match(/\*\*PROMPT START\*\*\s*\n([\s\S]*?)\*\*PROMPT END\*\*/);
  if (!m) throw new StudioError("validation", "DIRECTOR_PROMPT.md has no PROMPT START/END section.");
  return m[1]!.trim();
}

export async function writerPack(): Promise<string> {
  return (await readFile(path.join(process.cwd(), "docs", "reference", "WRITER_PACK.md"), "utf8")).trim();
}

export type DirectorTarget = { profile?: string | null; brandId?: string | null; topic?: string };

/**
 * System prompt for the story writer: Director block format, the universal writer
 * pack, then only this project's profile, subject rules and brand rules. The same
 * text is offered for copying to the manual ChatGPT workflow.
 */
export async function writerSystemPrompt(target: DirectorTarget = {}, ctx?: DirectorContext): Promise<string> {
  const c = ctx ?? (await directorContext(target));
  return [await directorPrompt(), await writerPack(), c.text].join("\n\n---\n\n");
}

export type Chat = (system: string, user: string) => Promise<string>;

/**
 * A chat function for one job. Every call goes through the budget guard under
 * `scope` (the project, or the studio ledger when there is no project yet).
 */
export function chatFor(llm: DirectorLlm, job: DirectorJob, scope: Scope, onUsage?: (u: Usage | null) => void): Chat {
  const { maxOutputTokens, effort } = JOB_LIMITS[job];
  return async (system, user) => {
    const reply =
      llm.provider === "openai"
        ? await openAiResponse({ scope, task: job, model: llm.model, instructions: system, text: user, maxOutputTokens, effort })
        : await geminiGenerate({ scope, task: job, model: llm.model, system, user, maxOutputTokens });
    onUsage?.(reply.usage);
    return reply.text;
  };
}

/** The text between the marker lines (markers included), or the whole reply when they are missing. */
export function extractBlocks(reply: string): string {
  const m = reply.match(/BEGIN STUDIO BLOCKS[\s\S]*?END STUDIO BLOCKS/);
  return m ? m[0] : reply.trim();
}

export function parseScores(reply: string): Scores | null {
  const m = reply.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]) as Partial<Scores>;
    if (typeof j.total !== "number") return null;
    return { scores: j.scores ?? {}, total: j.total, criticalFailures: j.criticalFailures ?? [], fixes: j.fixes ?? [] };
  } catch {
    return null;
  }
}

/** Red-team scoring prompt, brand-neutral; the brand's own rules are appended when there is a brand. */
export function scoreSystem(ctx: Pick<DirectorContext, "profile" | "maxCutS" | "brandRules">): string {
  return `You are the RED-TEAM reviewer for a 9:16 short storyboard (production profile: ${ctx.profile}) written in STUDIO BLOCKS.
Score /100 with these maxima (sum to 100): claims 25, hook 15, story 15, pacing 15, visual 15, narration 10, brand 5. total is the sum, not an average. "brand" scores fit to the profile and the brand rules below (full marks when there is no brand and none is used).
Critical failures: an unverified claim spoken or shown (in words or pictures); a fabricated source or number; no hook or no payoff; an EDIT cut over ${ctx.maxCutS} s (judge the EDIT cuts, not a talking shot's source-media DURATION); two adjacent cuts with the same setup without a stated match-cut or comparison reason; text asked for inside generated images; a broken rule or CTA from the BRAND RULES below; missing required Studio fields.
Reply with JSON only: {"scores":{"claims":n,"hook":n,"story":n,"pacing":n,"visual":n,"narration":n,"brand":n},"total":n,"criticalFailures":["..."],"fixes":["specific fix", ...]}${ctx.brandRules ? "\n\n" + ctx.brandRules : ""}`;
}

/** Sum usages; null as soon as one call's usage is unknown. */
function sumUsage(a: Usage | null | undefined, b: Usage | null): Usage | null {
  if (a === null || b === null) return null;
  if (a === undefined) return b;
  return { inputTokens: a.inputTokens + b.inputTokens, cachedInputTokens: a.cachedInputTokens + b.cachedInputTokens, outputTokens: a.outputTokens + b.outputTokens, reasoningTokens: a.reasoningTokens + b.reasoningTokens };
}

function usageCost(llm: DirectorLlm | null, u: Usage | null | undefined): number | null {
  if (u === undefined) return 0;
  const price = llm ? priceOf(llm.provider, llm.model) : null;
  return u && price ? costOf(price, u) : null;
}

/**
 * Story writer plus red-team scoring (one rewrite when under 90 or a critical failure).
 * `projectId` puts every call on that project's AI budget; without one the calls go on the studio ledger.
 */
export async function generateDirector(input: { subject: string; facts: string; projectId?: string } & DirectorTarget, chat?: Chat): Promise<DirectorDraft> {
  const writer = directorLlm("writer");
  const scorer = directorLlm("scoring") ?? writer;
  if (!writer && !chat) throw new StudioError("validation", "Director LLM is off. Enable STUDIO_OPENAI_ENABLED + OPENAI_API_KEY or STUDIO_GEMINI_ENABLED + GEMINI_API_KEY in .env.local.");
  const scope: Scope = input.projectId ? { projectId: input.projectId } : { studio: "director" };
  let writerUsage: Usage | null | undefined;
  let scoreUsage: Usage | null | undefined;
  const askWriter = chat ?? chatFor(writer!, "writer", scope, (u) => { writerUsage = sumUsage(writerUsage, u); });
  const askScore = chat ?? chatFor(scorer!, "scoring", scope, (u) => { scoreUsage = sumUsage(scoreUsage, u); });
  const ctx = await directorContext({ profile: input.profile, brandId: input.brandId, topic: input.topic ?? input.subject });
  const system = await writerSystemPrompt({}, ctx);
  const scoring = scoreSystem(ctx);
  const user = `SUBJECT: ${input.subject}\nAPPROVED FACTS / ASSETS: ${input.facts || "NONE"}\n\nThe owner pre-approves Phase 1: do it silently, run the red-team gate, and reply with the Phase 2 blocks only (BEGIN STUDIO BLOCKS ... END STUDIO BLOCKS). Every still-motion, broll-i2v and graphic shot needs an IMAGE PROMPT or a START IMAGE. If a shot states no claim, omit the CLAIMS field; never write CLAIMS: NONE.`;
  let text = extractBlocks(await askWriter(system, user));
  const rounds: DirectorDraft["rounds"] = [];
  for (let i = 0; i < 2; i++) {
    const scores = parseScores(await askScore(scoring, text));
    rounds.push({ scores });
    if (!scores || (scores.total >= 90 && scores.criticalFailures.length === 0) || i === 1) break;
    const fixes = [...scores.criticalFailures, ...scores.fixes].map((f) => `- ${f}`).join("\n");
    text = extractBlocks(await askWriter(system, `${user}\n\nYour previous blocks scored ${scores.total}/100. Fix these and return the full corrected blocks only:\n${fixes}\n\n${text}`));
  }
  const doc = parseDirector(text);
  return {
    provider: writer?.provider ?? "test",
    model: writer?.model ?? "test",
    scoreModel: scorer?.model ?? writer?.model ?? "test",
    text,
    rounds,
    profile: ctx.profile,
    errors: doc.errors,
    warnings: doc.warnings,
    usageByJob: { writer: writerUsage ?? null, scoring: scoreUsage ?? null },
    costUsd: ((w, c) => (w === null || c === null ? null : w + c))(usageCost(writer, writerUsage), usageCost(scorer, scoreUsage)),
  };
}
