/**
 * Creative research coordinator.
 * Purpose: two searches, at most four pages, one Sol synthesis, then one brief on the project.
 * Inputs: a project that already has an owner topic decision. Optional search and chat stand-ins for tests.
 * Outputs: the Master Content Brief. Incomplete research stays incomplete.
 * Dependencies: retrieval, contract, brief, Tavily through cost/providers, briefSynth through director/llm, the ledger.
 * Side effects: master-brief JSON in the project folder, and ledger rows only when the live provider runs.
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
import { readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { sha256 } from "@/lib/media/hash";
import { AUTOMATED_REVIEWER } from "@/lib/quality/approval";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { loadResearchProtocol, researchDisclaimer, researchMessages } from "./research-files/brief";
import { applyEvidence, BriefSchema, CreativeSchema, type MasterBrief, type ResearchSource } from "./research-files/contract";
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

/** Research the approved topic and write a brief. A second run after approval writes a draft. */
export async function developBrief(projectId: string, deps: { retriever?: Retriever; chat?: Chat; now?: string; allowLive?: boolean } = {}): Promise<MasterBrief> {
  const project = await readProject(projectId);
  if (!project.topicDecision) throw new StudioError("validation", "Confirm a topic before researching it.");
  const now = deps.now ?? new Date().toISOString();
  const queries = researchQueries(project.brief.topic, project.topicDecision.originalTopic);
  const retriever = deps.retriever ?? (deps.allowLive ? liveRetriever(projectId) : null);
  if (!retriever) return saveBrief(projectId, blank(project, "Tavily is not configured, so research did not run. No brief was invented.", queries));
  let sources: ResearchSource[] = [];
  let retrievalNote = "";
  try {
    const found = await pagesFor(projectId, queries, retriever, now);
    sources = found.sources;
    retrievalNote = found.note;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Research stopped.";
    return saveBrief(projectId, { ...blank(project, message, queries), sources });
  }
  if (!sources.length) return saveBrief(projectId, blank(project, retrievalNote || "No public sources were retrieved.", queries));
  const restrictions = (await readBrandTopicEditorial(project.brandId ?? "")).slice(0, 2000);
  const protocol = await loadResearchProtocol();
  const messages = researchMessages({
    protocol,
    topic: project.brief.topic,
    original: project.topicDecision.originalTopic,
    lunaTopics: project.topicDecision.lunaTopics,
    solRecommendedId: project.topicDecision.solRecommendedId,
    restrictions,
    sources,
  });
  const llm = directorLlm("briefSynth");
  const ask = deps.chat ?? (llm ? chatFor(llm, "briefSynth", { projectId }) : null);
  if (!ask) return saveBrief(projectId, { ...blank(project, "The research model is off. Sources were saved and nothing was synthesized.", queries), sources, restrictions, protocolSha256: messages.protocolSha256 });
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
    creative = CreativeSchema.parse(JSON.parse(await ask(messages.system, messages.user)));
  } catch (error) {
    const message = error instanceof Error ? error.message : "The research reply could not be used.";
    return saveBrief(projectId, { ...blank(project, message, queries), sources, restrictions, protocolSha256: messages.protocolSha256 });
  }
  const checked = applyEvidence(creative, sources);
  const recommended = project.topicDecision.solRecommendedId;
  const recommendedText = recommended ? project.topicDecision.lunaTopics[Number(recommended) - 1] : undefined;
  const brief: MasterBrief = {
    ...blank(project, retrievalNote, queries),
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
  if (saved.status === "pending_review") await stageClaims(projectId, saved);
  return saved;
}

/** Puts proposed claims on the project so the owner can review them. Does not lock the brief or verify anything. */
async function stageClaims(projectId: string, brief: MasterBrief): Promise<void> {
  const project = await readProject(projectId);
  if (project.briefLocked) return;
  await writeProject({
    ...project,
    brief: {
      ...project.brief,
      claims: brief.claims.map((c) => ({
        id: c.id,
        text: c.text,
        source: c.sourceId,
        verified: false,
        provenance: "proposed" as const,
        note: c.quoteMatched ? `support:${c.support}` : "quotation not in the retrieved text",
      })),
    },
    updatedAt: brief.sources[0]?.retrievedAt ?? new Date().toISOString(),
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
    return [{ id, text: c.text, source: c.sourceId, verified: false, provenance: "proposed" as const, note: c.quoteMatched ? `support:${c.support}` : "quotation not in the retrieved text" }];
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
