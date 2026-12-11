/**
 * Creative research coordinator.
 * Purpose: one Sol brief from the approved topic. Public pages are read only when the caller asks, then the same synthesis runs.
 * Inputs: a project that already has an owner topic decision. Optional search and chat stand-ins for tests.
 * Outputs: the Master Content Brief. Incomplete research stays incomplete.
 * Dependencies: retrieval, contract, brief, Tavily through cost/providers, briefSynth through director/llm, the ledger.
 * Side effects: master-brief JSON in the project folder, and ledger rows only when the live provider runs. The $0.20 hold is one process.
 * Consumers: the research and brief routes.
 * Must not: overwrite an approved brief, approve a claim, write a headline, or loop back for more searches.
 * Tests: research.test.ts.
 */
import { readFile, rm } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { tavilyExtract, tavilySearch } from "@/lib/cost/providers";
import { ledgerTotals } from "@/lib/cost/ledger";
import { estimateTokens, priceOf, worstCase } from "@/lib/cost/pricing";
import { chatFor, directorLlm, JOB_LIMITS, type Chat } from "@/lib/director/llm";
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge";
import { readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { sha256 } from "@/lib/media/hash";
import { AUTOMATED_REVIEWER } from "@/lib/quality/approval";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { loadResearchProtocol, researchDisclaimer, researchMessages } from "./research-files/brief";
import { brandTopicRulesText } from "@/lib/brands/brands";
import { readBrandProfile } from "@/lib/brands/store";
import { appendCreativeTrace, promptTrace } from "./start/trace";
import { storyState } from "./production-intent";
import { applyEvidence, BriefSchema, coerceCreativeReply, CreativeSchema, type MasterBrief, type ResearchSource } from "./research-files/contract";
import { assertPublicHttpUrl, freshUntil, researchQueries, sourceKind } from "./research-files/retrieval";
import { readProject, projectFile, writeProject } from "./store";
import type { Project } from "./schema";

export const RESEARCH_CAP_USD = 0.2;
export const SEARCH_USD = 0.008;
export const EXTRACT_USD = 0.008;
const TASKS = ["research-search", "research-extract", "briefSynth"];
const BRIEF = "master-brief.v1.json";
const DRAFT = "master-brief.draft.json";
const PREVIOUS = "master-brief.v1.previous.json";

const held = new Map<string, number>();
const MODEL_NOTE = "Written from the approved headline, the story concept as creative guidance, the brand file, and the model's knowledge. No external pages were read. Factual claims are not verified.";
const EXTERNAL_OFF = "External research was requested, but Tavily is not configured. No pages were read, and a model-only brief was not substituted.";

export type Retriever = {
  search: (query: string) => Promise<{ url: string; title: string; content: string; publishedAt?: string | null }[]>;
  extract: (urls: string[]) => Promise<{ url: string; text: string }[]>;
};

export function researchRoom(spentUsd: number, nextUsd: number): void {
  if (spentUsd + nextUsd > RESEARCH_CAP_USD + 1e-9) {
    throw new StudioError("validation", `Research budget is $${RESEARCH_CAP_USD.toFixed(2)}. $${spentUsd.toFixed(2)} is already used or reserved, and the next step could cost $${nextUsd.toFixed(2)}.`);
  }
}

export function holdResearchBudget(projectId: string, spentUsd: number, nextUsd: number): () => void {
  const pending = held.get(projectId) ?? 0;
  researchRoom(spentUsd + pending, nextUsd);
  held.set(projectId, pending + nextUsd);
  return () => held.set(projectId, Math.max(0, (held.get(projectId) ?? 0) - nextUsd));
}

async function spent(projectId: string): Promise<number> {
  const totals = await ledgerTotals({ projectId });
  return TASKS.reduce((n, task) => n + (totals.byTask[task]?.usd ?? 0), 0);
}

async function readJson(file: string): Promise<MasterBrief | null> {
  try {
    return BriefSchema.parse(JSON.parse(await readFile(file, "utf8")));
  } catch {
    return null;
  }
}

export async function readBrief(projectId: string): Promise<{ current: MasterBrief | null; draft: MasterBrief | null }> {
  return { current: await readJson(projectFile(projectId, BRIEF)), draft: await readJson(projectFile(projectId, DRAFT)) };
}

async function keepCompleted(projectId: string, note: string): Promise<void> {
  const current = await readJson(projectFile(projectId, BRIEF));
  if (current && current.status !== "incomplete") throw new StudioError("validation", note);
}

async function saveBrief(projectId: string, brief: MasterBrief): Promise<MasterBrief> {
  const current = await readJson(projectFile(projectId, BRIEF));
  const file = current?.status === "approved" ? DRAFT : BRIEF;
  await writeJsonAtomic(projectFile(projectId, file), BriefSchema.parse(brief));
  return brief;
}

function blank(project: Project, note: string, queries: [string, string] = ["", ""]): MasterBrief {
  const decision = project.topicDecision;
  return {
    schema: "studio.masterBrief.v1",
    status: "incomplete",
    note,
    decisionId: decision?.decisionId ?? "",
    topic: project.brief.topic,
    originalTopic: decision?.originalTopic ?? "",
    storyApproved: decision?.storyOrigin === "model" || decision?.storyOrigin === "owner",
    lunaTopics: decision?.lunaTopics ?? [],
    solRecommendedId: decision?.solRecommendedId ?? null,
    selectedDiffersFromRecommendation: false,
    protocolSha256: "",
    queries,
    sources: [],
    centralMessage: "",
    audience: "",
    whyTheyCare: "",
    discoveries: [],
    questions: [],
    opportunities: [],
    comparisons: [],
    before: "",
    after: "",
    engagement: [],
    claims: [],
    limits: [],
    disclaimer: researchDisclaimer(),
    restrictions: "",
    topicReviewRequired: false,
    approval: null,
  };
}

function liveRetriever(projectId: string): Retriever | null {
  if (!process.env.TAVILY_API_KEY) return null;
  return {
    search: (query) => tavilySearch({ projectId }, query),
    extract: (urls) => tavilyExtract({ projectId }, urls),
  };
}

async function pagesFor(projectId: string, queries: [string, string], retriever: Retriever, at: string): Promise<{ sources: ResearchSource[]; note: string }> {
  const soFar = await spent(projectId);
  const hits = [];
  for (const query of queries) {
    const release = holdResearchBudget(projectId, soFar, SEARCH_USD);
    try {
      hits.push(...await retriever.search(query));
    } finally {
      release();
    }
  }
  const chosen: { url: string; title: string; content: string; publishedAt: string | null }[] = [];
  const seen = new Set<string>();
  for (const hit of hits) {
    if (chosen.length >= 4 || seen.has(hit.url)) continue;
    try {
      await assertPublicHttpUrl(hit.url);
    } catch {
      continue;
    }
    seen.add(hit.url);
    chosen.push({ url: hit.url, title: hit.title, content: hit.content, publishedAt: hit.publishedAt ?? null });
  }
  let extracted = new Map<string, string>();
  let note = "";
  if (chosen.length) {
    const release = holdResearchBudget(projectId, await spent(projectId), EXTRACT_USD);
    try {
      extracted = new Map((await retriever.extract(chosen.map((h) => h.url))).map((p) => [p.url, p.text]));
    } catch (error) {
      note = `Page extract failed: ${error instanceof Error ? error.message : "unknown"}. Search snippets were kept.`;
    } finally {
      release();
    }
  }
  const sources = chosen.map((hit, i): ResearchSource => {
    const excerpt = (extracted.get(hit.url) || hit.content).slice(0, 8_000);
    const kind = sourceKind(hit.url, hit.title);
    const publisher = new URL(hit.url).hostname.replace(/^www\./, "");
    return { id: `S${i + 1}`, url: hit.url, title: hit.title, publisher, retrievedAt: at, publishedAt: hit.publishedAt, excerpt, sha256: sha256(excerpt), kind, freshUntil: freshUntil(kind, at) };
  });
  return { sources, note };
}

/** Write a brief for the approved topic. A second run after approval writes a draft. Public pages are read only when `external` is set or a retriever is passed. A key alone does not search. */
export async function developBrief(projectId: string, deps: { retriever?: Retriever; chat?: Chat | null; now?: string; external?: boolean } = {}): Promise<MasterBrief> {
  const project = await readProject(projectId);
  if (!project.topicDecision) throw new StudioError("validation", "Confirm a topic before developing a brief.");
  const now = deps.now ?? new Date().toISOString();
  const wantsPages = deps.external === true || Boolean(deps.retriever);
  if (!wantsPages) return synthesize(project, projectId, ["", ""], [], MODEL_NOTE, now, deps.chat);
  const queries = researchQueries(project.brief.topic, project.topicDecision.originalTopic);
  const retriever = deps.retriever ?? liveRetriever(projectId);
  if (!retriever) {
    await keepCompleted(projectId, EXTERNAL_OFF);
    return saveBrief(projectId, blank(project, EXTERNAL_OFF, queries));
  }
  let sources: ResearchSource[] = [];
  let retrievalNote = "";
  try {
    const found = await pagesFor(projectId, queries, retriever, now);
    sources = found.sources;
    retrievalNote = found.note;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Research stopped.";
    await keepCompleted(projectId, message);
    return saveBrief(projectId, { ...blank(project, message, queries), sources });
  }
  if (!sources.length) {
    const message = retrievalNote || "No public sources were retrieved.";
    await keepCompleted(projectId, message);
    return saveBrief(projectId, blank(project, message, queries));
  }
  return synthesize(project, projectId, queries, sources, retrievalNote, now, deps.chat);
}

async function synthesize(
  project: Project,
  projectId: string,
  queries: [string, string],
  sources: ResearchSource[],
  note: string,
  now: string,
  chat: Chat | null | undefined,
): Promise<MasterBrief> {
  const editorial = (await readBrandTopicEditorial(project.brandId ?? "")).trim();
  const knowledge = project.brandId ? await approvedKnowledgeBlock(project.brandId) : null;
  const profile = project.brandId ? await readBrandProfile(project.brandId).catch(() => null) : null;
  const restrictions = [editorial ? `BRAND TOPIC EDITORIAL\n${editorial}` : "", knowledge ? knowledge.trim() : ""].filter(Boolean).join("\n\n");
  const narrative = storyState(project);
  const protocol = await loadResearchProtocol();
  const messages = researchMessages({
    protocol,
    topic: project.brief.topic,
    original: narrative.story,
    storyApproved: narrative.approved,
    ownerDirection: narrative.ownerDirection,
    identity: profile ? brandTopicRulesText(profile) : "",
    lunaTopics: project.topicDecision?.lunaTopics ?? [],
    solRecommendedId: project.topicDecision?.solRecommendedId ?? null,
    restrictions,
    sources,
  });
  const llmForTrace = directorLlm("briefSynth");
  await appendCreativeTrace({
    kind: "brief",
    projectId,
    brandId: project.brandId ?? null,
    ...promptTrace("briefSynth", messages.system, messages.user, llmForTrace?.model ?? null),
  }).catch(() => undefined);
  const llm = directorLlm("briefSynth");
  const ask = chat === null ? null : chat ?? (llm ? chatFor(llm, "briefSynth", { projectId }) : null);
  const off = sources.length
    ? "The brief model is off. Pages were saved and nothing was synthesized."
    : "The brief model is off, so no brief was written.";
  if (!ask) return saveBrief(projectId, { ...blank(project, off, queries), sources, restrictions, protocolSha256: messages.protocolSha256 });
  const price = priceOf(llm?.provider ?? "openai", llm?.model ?? "gpt-6.2-sol");
  const solUsd = price ? worstCase(price, estimateTokens(messages.system) + estimateTokens(messages.user), JOB_LIMITS.briefSynth.maxOutputTokens) : RESEARCH_CAP_USD;
  try {
    researchRoom(await spent(projectId) + (held.get(projectId) ?? 0), solUsd);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Research budget exhausted.";
    return saveBrief(projectId, { ...blank(project, message, queries), sources, restrictions, protocolSha256: messages.protocolSha256 });
  }
  let creative;
  try {
    creative = CreativeSchema.parse(coerceCreativeReply(JSON.parse(await ask(messages.system, messages.user))));
  } catch (error) {
    const message = error instanceof Error ? error.message : "The brief reply could not be used.";
    return saveBrief(projectId, { ...blank(project, message, queries), sources, restrictions, protocolSha256: messages.protocolSha256 });
  }
  const checked = applyEvidence(creative, sources);
  const recommended = project.topicDecision?.solRecommendedId;
  const recommendedText = recommended ? project.topicDecision?.lunaTopics[Number(recommended) - 1] : undefined;
  const brief: MasterBrief = {
    ...blank(project, note, queries),
    status: "pending_review",
    protocolSha256: messages.protocolSha256,
    sources,
    restrictions,
    selectedDiffersFromRecommendation: Boolean(recommendedText && recommendedText !== project.brief.topic),
    ...checked,
    disclaimer: researchDisclaimer(),
    claims: checked.claims.map((c, i) => ({ ...c, id: `C${i + 1}` })),
  };
  const saved = await saveBrief(projectId, brief);
  if (saved.status === "pending_review") await stageClaims(projectId, saved, now);
  return saved;
}

function proposedClaim(c: MasterBrief["claims"][number]) {
  return {
    id: c.id,
    text: c.text,
    source: c.sourceId,
    verified: false,
    provenance: "proposed" as const,
    note: c.quoteMatched ? `support:${c.support}` : c.quote.trim() ? "quotation not in the retrieved text" : "needs verification; no external source",
  };
}

/** Puts proposed claims on the project so the owner can review them. Does not lock the brief or verify anything. */
async function stageClaims(projectId: string, brief: MasterBrief, at: string): Promise<void> {
  const project = await readProject(projectId);
  if (project.briefLocked) return;
  await writeProject({
    ...project,
    brief: {
      ...project.brief,
      claims: brief.claims.map(proposedClaim),
    },
    updatedAt: at,
  });
}

/** The owner accepts or rejects the brief. Acceptance locks the topic and message. It does not verify claims. */
export async function reviewBrief(projectId: string, input: { decision: "approve" | "reject"; by: string; notes?: string }, at = new Date().toISOString()): Promise<MasterBrief> {
  const by = input.by.trim();
  if (!by || by === AUTOMATED_REVIEWER) throw new StudioError("validation", "A person has to review the brief. The studio never approves one.");
  const { current, draft } = await readBrief(projectId);
  const target = draft?.status === "pending_review" ? draft : current;
  if (!target || target.status === "incomplete") throw new StudioError("validation", "There is no completed brief to review.");
  const next: MasterBrief = { ...target, status: input.decision === "approve" ? "approved" : "rejected", approval: { status: input.decision === "approve" ? "approved" : "rejected", by, at, notes: input.notes?.trim() ?? "" } };
  const reviewingDraft = draft?.status === "pending_review";
  if (input.decision === "reject") {
    await writeJsonAtomic(projectFile(projectId, reviewingDraft ? DRAFT : BRIEF), next);
    return next;
  }
  if (reviewingDraft && current?.status === "approved") await writeJsonAtomic(projectFile(projectId, PREVIOUS), current);
  await writeJsonAtomic(projectFile(projectId, BRIEF), next);
  if (reviewingDraft) await rm(projectFile(projectId, DRAFT), { force: true });
  const project = await readProject(projectId);
  const ownerClaims = project.brief.claims.filter((c) => c.provenance === "owner");
  const used = new Set(ownerClaims.map((c) => c.id));
  const proposed = next.claims.flatMap((c) => {
    if (ownerClaims.some((o) => o.id === c.id && o.text === c.text)) return [];
    let id = c.id;
    while (used.has(id)) id = `${id}-b`;
    used.add(id);
    return [{ ...proposedClaim(c), id }];
  });
  await writeProject({
    ...project,
    briefLocked: true,
    objective: project.objective || next.centralMessage,
    brief: {
      ...project.brief,
      topic: project.topicDecision?.selectedTopic || project.brief.topic,
      audience: next.audience,
      takeaway: next.centralMessage,
      disclaimer: next.disclaimer,
      claims: [...ownerClaims, ...proposed],
    },
    history: [...project.history, { at, event: "brief_review", detail: `approved by ${by}` }],
    updatedAt: at,
  });
  return next;
}
