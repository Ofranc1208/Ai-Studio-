/**
 * Creative research coordinator.
 * Purpose: one Master Brief from the approved story and title. Public pages are read only when the caller asks.
 * Sequence: one input snapshot, then either one synthesis call, or a reserved external run
 * (one question call, two searches, up to four pages, at most one follow-up search, one synthesis call).
 * Inputs: a project that already has an owner topic decision. Optional search and chat stand-ins for tests.
 * Outputs: the Master Content Brief. A failed run does not replace a completed brief.
 * Dependencies: research-files. Tavily is used only by the live retriever.
 * Side effects: master-brief JSON, and ledger rows only when a live provider runs.
 * Cost is recorded. A dollar total does not stop the run. A ledger row replaces that step's in-memory slice so the same process does not count it twice.
 * Consumers: the research and brief routes.
 * Must not: overwrite an approved or pending brief on failure, approve a claim, write a headline, run more than one follow-up search, or substitute a model-only brief when requested pages were not read.
 * Tests: research.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { tavilyExtract, tavilySearch } from "@/lib/cost/providers";
import { sha256 } from "@/lib/media/hash";
import { priceOf } from "@/lib/cost/pricing";
import { briefFollowEffortOverride, briefPlanningEffortOverride, chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { appendCreativeTrace, promptTrace } from "./start/trace";
import { acceptFollowUp, acceptReading, acceptResearchQuestions, followPages, pagesFor, type ChooseReading, type ResearchLead, type Retriever } from "./research-files/retrieval";
import { followUpMessages, readingMessages, searchQuestionMessages } from "./research-files/brief";
import {
  briefReserveUsd,
  FOLLOW_OUTPUT_TOKENS,
  followReserveUsd,
  holdResearchBudget,
  QUESTION_OUTPUT_TOKENS,
  questionReserveUsd,
  READING_OUTPUT_TOKENS,
  researchInputTokens,
  researchOperationUsd,
  reviewReserveUsd,
  RESEARCH_STEP_EFFORT,
  researchSpent,
  settleSlice,
} from "./research-files/budget";
import { prepareResearchContext, researchInputs } from "./research-files/context";
import { noteBriefGeneration, startBriefGeneration } from "./research-files/generation";
import { acquireBriefLock } from "./research-files/lock";
import { incompleteBrief, saveIncomplete } from "./research-files/persist";
import { synthesizeBrief } from "./research-files/synthesize";
import { readProject } from "./store";
import type { MasterBrief, ResearchSource } from "./research-files/contract";

export { SEARCH_USD, EXTRACT_USD, holdResearchBudget, researchHoldUsd } from "./research-files/budget";
export type { Retriever } from "./research-files/retrieval";
export { readBrief, readBriefWorkspace, reviewBrief } from "./research-files/persist";

const MODEL_NOTE = "Written from the approved headline, the story concept as creative guidance, the brand file, and the model's knowledge. No external pages were read. Factual claims are not verified.";

function excludedPassages(selected: number[] | undefined, total: number | undefined): number[] {
  if (!selected || !total || total <= selected.length) return [];
  const kept = new Set(selected);
  return Array.from({ length: total }, (_, index) => index).filter((index) => !kept.has(index));
}
const EXTERNAL_OFF = "External research was requested, but Tavily is not configured. No pages were read, and a model-only brief was not substituted.";
const QUESTIONS_UNUSABLE = "The research questions could not be used. No pages were read, and a model-only brief was not substituted.";
const MODEL_OFF = "The brief model is off, so no brief was written.";
const NO_PRICE = "The brief model has no known price, so research did not start.";

function liveRetriever(projectId: string): Retriever | null {
  if (!process.env.TAVILY_API_KEY) return null;
  return {
    search: (query) => tavilySearch({ projectId }, query),
    extract: (urls) => tavilyExtract({ projectId }, urls),
  };
}

function failureNote(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

async function noteStep(projectId: string, step: string, started: number, beforeUsd: number, fields: Record<string, unknown>): Promise<void> {
  const chargedUsd = Math.round(((await researchSpent(projectId)) - beforeUsd) * 1e6) / 1e6;
  await noteBriefGeneration(projectId, step, { durationMs: Date.now() - started, chargedUsd, ...fields });
}

/** Write a brief for the approved topic. A second run after approval writes a draft. Public pages are read only when `external` is set or a retriever is passed. A key alone does not search. */
export async function developBrief(projectId: string, deps: { retriever?: Retriever; chat?: Chat | null; now?: string; external?: boolean; credibilityNote?: string; revisionNote?: string } = {}): Promise<MasterBrief> {
  const releaseLock = await acquireBriefLock(projectId);
  try {
    return await writeBrief(projectId, deps);
  } finally {
    await releaseLock();
  }
}

async function writeBrief(projectId: string, deps: { retriever?: Retriever; chat?: Chat | null; now?: string; external?: boolean; credibilityNote?: string; revisionNote?: string }): Promise<MasterBrief> {
  const project = await readProject(projectId);
  if (!project.topicDecision) throw new StudioError("validation", "Confirm a topic before developing a brief.");
  const now = deps.now ?? new Date().toISOString();
  const ctx = await prepareResearchContext(project, now, deps.credibilityNote, deps.revisionNote);
  await startBriefGeneration(projectId, {
    story: ctx.story,
    title: project.brief.topic,
    decisionId: ctx.decisionId,
    storyApproved: ctx.storyApproved,
    protocolSha256: sha256(ctx.protocol),
    searchPromptSha256: sha256(ctx.searchPrompt),
    followPromptSha256: sha256(ctx.followPrompt),
  });
  const wantsPages = deps.external === true || Boolean(deps.retriever);
  if (!wantsPages) return synthesizeBrief(ctx, ["", ""], [], MODEL_NOTE, deps.chat);
  const retriever = deps.retriever ?? liveRetriever(projectId);
  if (!retriever) return saveIncomplete(projectId, incompleteBrief(project, EXTERNAL_OFF));
  const llm = directorLlm("briefSynth");
  const price = priceOf(llm?.provider ?? "openai", llm?.model ?? "gpt-6.2-sol");
  if (!price) return saveIncomplete(projectId, incompleteBrief(project, NO_PRICE));
  const ceiling = researchInputTokens(ctx);
  const operation = researchOperationUsd(price, ceiling.questionIn, ceiling.briefIn);
  let release: ((part?: number) => void) | undefined;
  try {
    release = holdResearchBudget(projectId, await researchSpent(projectId), operation);
  } catch (error) {
    return saveIncomplete(projectId, incompleteBrief(project, failureNote(error, "Research budget exhausted.")));
  }
  try {
    // Question effort is its own setting. It does not read STUDIO_DIRECTOR_BRIEF_EFFORT. Unset means medium: planning frames the whole investigation.
    const planEffort = briefPlanningEffortOverride() ?? RESEARCH_STEP_EFFORT;
    const ask = deps.chat === null ? null : deps.chat ?? (llm ? chatFor(llm, "briefSynth", { projectId }, undefined, { maxOutputTokens: QUESTION_OUTPUT_TOKENS, effort: planEffort }) : null);
    if (!ask) return saveIncomplete(projectId, incompleteBrief(project, MODEL_OFF));
    const planStarted = Date.now();
    const planSpent = await researchSpent(projectId);
    const messages = searchQuestionMessages({ instructions: ctx.searchPrompt, ...researchInputs(ctx) });
    const questionTrace = promptTrace("briefSynth", messages.system, messages.user, llm?.model ?? null);
    questionTrace.maxOutputTokens = QUESTION_OUTPUT_TOKENS;
    questionTrace.effort = planEffort;
    questionTrace.effortEchoedByProvider = false;
    await appendCreativeTrace({ kind: "brief-questions", projectId, ...questionTrace }).catch(() => undefined);
    let queries: [string, string];
    try {
      const accepted = await settleSlice(projectId, release, questionReserveUsd(price, ceiling.questionIn), async () => (
        acceptResearchQuestions(await ask(messages.system, messages.user), ctx.story, project.brief.topic)
      ));
      if (!accepted) return saveIncomplete(projectId, incompleteBrief(project, QUESTIONS_UNUSABLE));
      queries = accepted;
      await noteStep(projectId, "planning", planStarted, planSpent, {
        model: llm?.model ?? null,
        effort: planEffort,
        questions: queries,
      });
    } catch (error) {
      return saveIncomplete(projectId, incompleteBrief(project, failureNote(error, "Research questions stopped.")));
    }
    // The reading choice: which results are worth reading for these questions. Off when the protocol has no reading section.
    const readEffort = RESEARCH_STEP_EFFORT;
    const readAsk = !ctx.readPrompt || deps.chat === null ? null : deps.chat ?? (llm ? chatFor(llm, "briefSynth", { projectId }, undefined, { maxOutputTokens: READING_OUTPUT_TOKENS, effort: readEffort }) : null);
    const chooseFor = (questions: string[]): ChooseReading | undefined => readAsk ? async (candidates) => {
      const messages = readingMessages({ instructions: ctx.readPrompt, topic: project.brief.topic, original: ctx.story, questions, candidates, limit: 5 });
      return settleSlice(projectId, release as (part?: number) => void, followReserveUsd(price, 4_000), async () => (
        acceptReading(await readAsk(messages.system, messages.user), candidates.map((c) => c.url))
      ));
    } : undefined;
    let sources: ResearchSource[] = [];
    let leads: ResearchLead[] = [];
    let retrievalNote = "";
    try {
      const retrievalStarted = Date.now();
      const retrievalSpent = await researchSpent(projectId);
      const found = await pagesFor(queries, retriever, now, (usd, run) => settleSlice(projectId, release as (part?: number) => void, usd, run), { projectId, story: ctx.story, title: project.brief.topic, choose: chooseFor(queries) });
      sources = found.sources;
      leads = found.leads;
      retrievalNote = found.note;
      await noteStep(projectId, "retrieval", retrievalStarted, retrievalSpent, {
        queries,
        skipped: found.skipped,
        candidates: found.candidates,
        reading: found.reading ? { effort: readEffort, ...found.reading } : null,
        leads: found.leads.map((lead) => ({ url: lead.url, reason: lead.reason })),
        sources: sources.map((source) => ({
          id: source.id,
          url: source.url,
          title: source.title,
          coverage: source.coverage,
          selectedPassages: source.passages ?? [],
          excludedPassages: excludedPassages(source.passages, source.totalPassages),
          totalPassages: source.totalPassages ?? null,
          fullTextFile: source.fullTextFile ?? null,
        })),
      });
    } catch (error) {
      return saveIncomplete(projectId, incompleteBrief(project, failureNote(error, "Research stopped."), queries, sources));
    }
    if (!sources.length) return saveIncomplete(projectId, incompleteBrief(project, retrievalNote || "No public sources were retrieved.", queries));
    // One sufficiency decision. Its effort is separate from synthesis. A failed follow-up keeps the first pages.
    let followNote = "";
    try {
      const followEffort = briefFollowEffortOverride() ?? RESEARCH_STEP_EFFORT;
      const followAsk = deps.chat === null ? null : deps.chat ?? (llm ? chatFor(llm, "briefSynth", { projectId }, undefined, { maxOutputTokens: FOLLOW_OUTPUT_TOKENS, effort: followEffort }) : null);
      if (followAsk) {
        const followStarted = Date.now();
        const followSpent = await researchSpent(projectId);
        const follow = followUpMessages({ instructions: ctx.followPrompt, queries, sources, leads, ...researchInputs(ctx) });
        const followTrace = promptTrace("briefSynth", follow.system, follow.user, llm?.model ?? null);
        followTrace.maxOutputTokens = FOLLOW_OUTPUT_TOKENS;
        followTrace.effort = followEffort;
        followTrace.effortEchoedByProvider = false;
        await appendCreativeTrace({ kind: "brief-followup", projectId, ...followTrace }).catch(() => undefined);
        const question = await settleSlice(projectId, release as (part?: number) => void, followReserveUsd(price, 8_000), async () => (
          acceptFollowUp(await followAsk(follow.system, follow.user), ctx.story, project.brief.topic, queries)
        ));
        if (question) {
          const more = await followPages(question, sources, retriever, now, (usd, run) => settleSlice(projectId, release as (part?: number) => void, usd, run), projectId, { story: ctx.story, title: project.brief.topic }, chooseFor([question]));
          sources = [...sources, ...more.sources];
          followNote = more.sources.length ? `Follow-up search: ${question}` : (more.note || "Follow-up search found no new page.");
          await noteStep(projectId, "follow-up", followStarted, followSpent, {
            model: llm?.model ?? null,
            effort: followEffort,
            question,
            sufficient: false,
            skipped: more.skipped,
            candidates: more.candidates,
            reading: more.reading,
            added: more.sources.map((source) => source.id),
          });
        } else {
          followNote = "No follow-up search.";
          await noteBriefGeneration(projectId, "follow-up", {
            model: llm?.model ?? null,
            effort: followEffort,
            question: null,
            sufficient: true,
          });
        }
      }
    } catch (error) {
      followNote = `Follow-up stopped: ${failureNote(error, "unknown")}. The first pages were kept.`;
    }
    retrievalNote = [retrievalNote, followNote].filter(Boolean).join(" ");
    return await synthesizeBrief(ctx, queries, sources, retrievalNote, deps.chat, {
      release,
      briefUsd: briefReserveUsd(price, ceiling.briefIn),
      reviewUsd: reviewReserveUsd(price, ceiling.briefIn),
    });
  } finally {
    release();
  }
}
