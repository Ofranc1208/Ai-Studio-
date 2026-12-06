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
 * brand extraction and actor ranking = gpt-6-luna. Gemini fallback, when that
 * path is enabled, is gemini-3.5-flash-lite.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { isOpenAiEnabled } from "@/lib/openai";
import { parseDirector } from "./parse";
import { directorContext, type DirectorContext } from "./profiles";

export type DirectorJob = "writer" | "scoring" | "topics" | "brand" | "actors";
export type DirectorLlm = { provider: "openai" | "gemini"; model: string };
export type Scores = { scores: Record<string, number>; total: number; criticalFailures: string[]; fixes: string[] };
export type TokenUsage = { inputTokens: number; outputTokens: number; reasoningTokens: number; thoughtsTokens: number };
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
  usage: TokenUsage;
  usageByJob: { writer: TokenUsage; scoring: TokenUsage };
  estimatedUsd: number;
};

export const DIRECTOR_JOBS: DirectorJob[] = ["writer", "scoring", "topics", "brand", "actors"];

const OPENAI_DEFAULTS: Record<DirectorJob, string> = {
  writer: "gpt-6.1-terra",
  scoring: "gpt-6-luna",
  topics: "gpt-6-luna",
  brand: "gpt-6-luna",
  actors: "gpt-6-luna",
};

const OPENAI_ENV: Record<DirectorJob, string> = {
  writer: "STUDIO_DIRECTOR_MODEL",
  scoring: "STUDIO_DIRECTOR_SCORE_MODEL",
  topics: "STUDIO_DIRECTOR_TOPICS_MODEL",
  brand: "STUDIO_DIRECTOR_BRAND_MODEL",
  actors: "STUDIO_DIRECTOR_ACTORS_MODEL",
};

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function emptyUsage(): TokenUsage {
  return { inputTokens: 0, outputTokens: 0, reasoningTokens: 0, thoughtsTokens: 0 };
}

export function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    reasoningTokens: a.reasoningTokens + b.reasoningTokens,
    thoughtsTokens: a.thoughtsTokens + b.thoughtsTokens,
  };
}

/** OpenAI standard rates (USD / 1M tokens, short context). Cache writes are not modelled here. */
const OPENAI_RATES: Record<string, { input: number; output: number }> = {
  "gpt-6.1-terra": { input: 1, output: 5 },
  "gpt-6-luna": { input: 0.1, output: 0.5 },
  "gpt-6.2-sol": { input: 2, output: 10 },
};

const GEMINI_RATES: Record<string, { input: number; output: number }> = {
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-4-neon": { input: 3, output: 15 },
};

/** Rough USD from token counts. Thinking/reasoning tokens are billed as output. */
export function estimateUsd(provider: string, model: string, usage: TokenUsage): number {
  const rates = provider === "gemini" ? GEMINI_RATES[model] : OPENAI_RATES[model];
  if (!rates) return 0;
  // OpenAI outputTokens already includes reasoning. Gemini thoughts are billed as output and are separate from candidates.
  const out = provider === "gemini" ? usage.outputTokens + usage.thoughtsTokens : usage.outputTokens;
  return (usage.inputTokens * rates.input + out * rates.output) / 1_000_000;
}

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

function extractOpenAiText(j: { output_text?: string; output?: { type?: string; content?: { type?: string; text?: string }[] }[] }): string {
  if (j.output_text?.trim()) return j.output_text;
  const parts: string[] = [];
  for (const item of j.output ?? []) {
    if (item.type !== "message") continue;
    for (const c of item.content ?? []) {
      if (c.text) parts.push(c.text);
    }
  }
  return parts.join("\n");
}

function usageFromOpenAi(j: { usage?: { input_tokens?: number; output_tokens?: number; output_tokens_details?: { reasoning_tokens?: number } } }): TokenUsage {
  const u = j.usage;
  return {
    inputTokens: u?.input_tokens ?? 0,
    outputTokens: u?.output_tokens ?? 0,
    reasoningTokens: u?.output_tokens_details?.reasoning_tokens ?? 0,
    thoughtsTokens: 0,
  };
}

function usageFromGemini(j: { usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number } }): TokenUsage {
  const u = j.usageMetadata;
  return {
    inputTokens: u?.promptTokenCount ?? 0,
    outputTokens: u?.candidatesTokenCount ?? 0,
    reasoningTokens: 0,
    thoughtsTokens: u?.thoughtsTokenCount ?? 0,
  };
}

export function chatFor(llm: DirectorLlm, job: DirectorJob, onUsage?: (u: TokenUsage) => void): Chat {
  return async (system, user) => {
    const ctl = AbortSignal.timeout(300_000);
    if (llm.provider === "openai") {
      const r = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        signal: ctl,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({
          model: llm.model,
          instructions: system,
          input: user,
          max_output_tokens: job === "writer" ? 32_000 : 6_000,
          reasoning: { effort: job === "writer" ? "medium" : "low" },
        }),
      });
      const j = (await r.json().catch(() => ({}))) as {
        output_text?: string;
        output?: { type?: string; content?: { type?: string; text?: string }[] }[];
        error?: { message?: string };
        usage?: { input_tokens?: number; output_tokens?: number; output_tokens_details?: { reasoning_tokens?: number } };
      };
      if (!r.ok) throw new StudioError("validation", `OpenAI ${r.status}: ${j.error?.message ?? "request failed"}`);
      onUsage?.(usageFromOpenAi(j));
      return extractOpenAiText(j);
    }
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(llm.model)}:generateContent`, {
      method: "POST",
      signal: ctl,
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }] }),
    });
    const j = (await r.json().catch(() => ({}))) as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      error?: { message?: string };
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
    };
    if (!r.ok) throw new StudioError("validation", `Gemini ${r.status}: ${j.error?.message ?? "request failed"}`);
    onUsage?.(usageFromGemini(j));
    return (j.candidates?.[0]?.content?.parts ?? []).filter((x) => !x.thought).map((x) => x.text ?? "").join("");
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

export async function generateDirector(input: { subject: string; facts: string } & DirectorTarget, chat?: Chat): Promise<DirectorDraft> {
  const writer = directorLlm("writer");
  const scorer = directorLlm("scoring");
  if (!writer && !chat) throw new StudioError("validation", "Director LLM is off. Enable STUDIO_OPENAI_ENABLED + OPENAI_API_KEY or STUDIO_GEMINI_ENABLED + GEMINI_API_KEY in .env.local.");
  let writerUsage = emptyUsage();
  let scoreUsage = emptyUsage();
  const askWriter = chat ?? chatFor(writer!, "writer", (u) => {
    writerUsage = addUsage(writerUsage, u);
  });
  const askScore = chat ?? chatFor(scorer ?? writer!, "scoring", (u) => {
    scoreUsage = addUsage(scoreUsage, u);
  });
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
    usage: addUsage(writerUsage, scoreUsage),
    usageByJob: { writer: writerUsage, scoring: scoreUsage },
    estimatedUsd:
      estimateUsd(writer?.provider ?? "openai", writer?.model ?? "", writerUsage) +
      estimateUsd((scorer ?? writer)?.provider ?? "openai", (scorer ?? writer)?.model ?? "", scoreUsage),
  };
}
