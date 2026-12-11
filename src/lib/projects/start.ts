/**
 * Public entry for Creative Studio.
 * Responsibility: create one production when the owner confirms a topic decision, and re-export the specialists.
 * A decision id is the identity. The same topic wording with a new decision id is a separate production.
 * A YouTube headline, when it exists, updates that project. The older headline-required call remains for callers that already have a headline and no decision id.
 * Topic discovery lives in ./start/discover.ts. Topic evaluation lives in ./start/evaluate.ts. Headlines live in ./start/headline.ts. Text limits live in ./start/text.ts.
 * Inputs: selected topic, brand, decision id or headline, optional Luna lines and Sol recommendation.
 * Outputs: the project and where its internal name came from.
 * Dependencies: store, topic history, directorLlm("topics") only when no internal name was supplied.
 * Side effects: one project folder and one topic-history row. A repeated decision id returns the same project.
 * Must not: regenerate Luna topics, approve claims, or start research.
 * Tests: start.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { appendConfirmedTopic, normalizeTopicText, recordHeadline } from "@/lib/brands/topic-history";
import { brandSlug } from "@/lib/brands/brands";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { PROFILE_MAX_CUT_S, resolveProfile } from "@/lib/director/profiles";
import { createProject, listProjects, projectExists, readProject, writeProject } from "./store";
import type { Project } from "./schema";
import { TOPIC_TEXT_MAX, acceptSource, cleanTitle, fallbackTitle, youtubeHeadlineError } from "./start/text";

export { TOPIC_TEXT_MAX, YOUTUBE_TITLE_MAX, acceptSource, cleanTitle, fallbackTitle, youtubeHeadlineError } from "./start/text";
export { distinctTopics, exploreTopic, loadSharedCreativeJudgment, loadTopicBrief, loadUniversalTopicGuide, parseExplore, tooSimilar } from "./start/discover";
export type { ExploreResult } from "./start/discover";
export { evaluateTopics, pickRecommendation, weightedOverall } from "./start/evaluate";
export type { EvalResult, TopicScore } from "./start/evaluate";
export { parseHeadline, suggestYoutubeHeadline } from "./start/headline";
export type { HeadlineResult } from "./start/headline";
export { inspireTopic, parseInspire } from "./start/inspire";
export type { InspireResult } from "./start/inspire";

const TITLE_SYSTEM = "You name short vertical videos. Reply with ONLY an internal project name: 2 to 6 words, a natural grammatical headline, no quotes, no trailing punctuation. This is not the public YouTube title. Do not include the brand name unless it is the topic.";

/** Internal project name. Not the public YouTube headline. */
export async function suggestTitle(idea: string, brandName: string, chat?: Chat, projectId?: string): Promise<{ title: string; source: "luna" | "fallback" }> {
  const llm = directorLlm("topics");
  const scope = projectId ? { projectId } : { studio: "topics" as const };
  const ask = chat ?? (llm ? chatFor(llm, "topics", scope) : null);
  if (ask) {
    try {
      const t = cleanTitle(await ask(TITLE_SYSTEM, `Brand: ${brandName}\nIdea: ${idea}`));
      if (t) return { title: t, source: "luna" };
    } catch {
      // a name must still exist when the topics model is down
    }
  }
  return { title: fallbackTitle(idea), source: "fallback" };
}

const DECISION_ID = /^[a-z0-9-]{8,80}$/;

export type StartProjectOptions = {
  chat?: Chat;
  displayName?: string;
  skipTitleLlm?: boolean;
  originalTopic?: string;
  /** Required when originalTopic is set. model = kept from Astra. owner = the owner marked this text as the story. */
  storyOrigin?: "model" | "owner";
  ownerDirection?: string;
  youtubeHeadline?: string;
  /** Same key on a retry returns the project from the first successful create. */
  idempotencyKey?: string;
  /** Stable id for this owner confirmation. Retries of this id return the same project. */
  decisionId?: string;
  /** Luna's three lines, unchanged. */
  lunaTopics?: string[];
  /** Sol's recommended topic id, such as "02", or null when Sol recommended none. */
  solRecommendedId?: string | null;
};

type Started = { project: Project; titleSource: "luna" | "fallback" | "explore" };

const inflight = new Map<string, Promise<Started>>();
const finished = new Map<string, string>();

async function projectForDecision(brandId: string, topic: string, headline: string): Promise<Project | null> {
  const topicKey = normalizeTopicText(topic);
  const headlineKey = normalizeTopicText(headline);
  for (const p of await listProjects()) {
    if (p.brandId !== brandId) continue;
    if (normalizeTopicText(p.brief?.topic ?? "") !== topicKey) continue;
    if (normalizeTopicText(p.brief?.youtubeHeadline ?? "") !== headlineKey) continue;
    return p;
  }
  return null;
}

async function projectForDecisionId(decisionId: string): Promise<Project | null> {
  for (const p of await listProjects()) {
    if (p.topicDecision?.decisionId === decisionId) return p;
  }
  return null;
}

/** Write a headline onto the project that already exists. Does not create a project. */
export async function setProjectHeadline(projectId: string, youtubeHeadline: string): Promise<Project> {
  const headlineError = youtubeHeadlineError(youtubeHeadline);
  if (headlineError) throw new StudioError("validation", headlineError);
  const headline = youtubeHeadline.replace(/\s+/g, " ").trim();
  const current = await readProject(projectId);
  const project = await writeProject({ ...current, brief: { ...current.brief, youtubeHeadline: headline }, updatedAt: new Date().toISOString() });
  if (project.brandId) await recordHeadline(project.brandId, project.id, headline);
  return project;
}

/** Create a project when the owner confirms a topic, or when an older caller already has a headline. */
export async function startProject(
  idea: string,
  brandId: string,
  brandName: string,
  opts: StartProjectOptions = {},
): Promise<Started> {
  const decisionId = opts.decisionId?.trim().toLowerCase();
  if (decisionId && !DECISION_ID.test(decisionId)) throw new StudioError("validation", "The topic decision id is not valid.");
  const headlineRaw = opts.youtubeHeadline?.replace(/\s+/g, " ").trim() ?? "";
  if (!decisionId || headlineRaw) {
    const headlineError = youtubeHeadlineError(headlineRaw);
    if (headlineError) throw new StudioError("validation", headlineError);
  }
  const headline = headlineRaw;
  const text = acceptSource(idea);
  const decision = decisionId ?? `${brandId}|${normalizeTopicText(text)}|${normalizeTopicText(headline)}`;
  const keys = [opts.idempotencyKey?.trim(), decision].filter((k): k is string => Boolean(k));

  for (const key of keys) {
    const pending = inflight.get(key);
    if (pending) return pending;
  }

  const run = (async () => {
    for (const key of keys) {
      const id = finished.get(key);
      if (id && await projectExists(id)) return { project: await readProject(id), titleSource: "explore" as const };
    }
    const result = await createOnce(text, brandId, brandName, headline, { ...opts, decisionId });
    for (const key of keys) finished.set(key, result.project.id);
    return result;
  })();
  for (const key of keys) inflight.set(key, run);
  try {
    return await run;
  } finally {
    for (const key of keys) inflight.delete(key);
  }
}

async function createOnce(
  text: string,
  brandId: string,
  brandName: string,
  headline: string,
  opts: StartProjectOptions,
): Promise<Started> {
  const existing = opts.decisionId ? await projectForDecisionId(opts.decisionId) : await projectForDecision(brandId, text, headline);
  if (existing) return { project: existing, titleSource: "explore" };

  const chat = opts.chat;
  const preset = opts.displayName ? cleanTitle(opts.displayName) : "";
  const initialTitle = preset || fallbackTitle(text);
  const base = brandSlug(initialTitle).slice(0, 50) || "new-project";
  let id = base;
  for (let n = 2; await projectExists(id); n++) {
    if (n > 50) throw new StudioError("validation", "Too many projects with that name; try different words.");
    id = `${base}-${n}`;
  }

  const format = { durationS: 45, width: 1080, height: 1920, fps: 30, maxCutS: PROFILE_MAX_CUT_S[resolveProfile({ brandId })] };
  const brief = { topic: text, youtubeHeadline: headline };
  const lunaTopics = (opts.lunaTopics ?? []).map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 3);
  const originalTopic = (opts.originalTopic ?? "").replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, TOPIC_TEXT_MAX);
  if (opts.decisionId && originalTopic && opts.storyOrigin !== "model" && opts.storyOrigin !== "owner") {
    throw new StudioError("validation", "Mark the text as the story before confirming it.");
  }
  const ownerDirection = (opts.ownerDirection ?? "").replace(/\s+/g, " ").trim().slice(0, 2000);
  const topicDecision = opts.decisionId
    ? { decisionId: opts.decisionId, originalTopic, ...(originalTopic && opts.storyOrigin ? { storyOrigin: opts.storyOrigin } : {}), ...(ownerDirection ? { ownerDirection } : {}), lunaTopics, solRecommendedId: opts.solRecommendedId ?? null, selectedTopic: text, at: new Date().toISOString() }
    : undefined;

  if (!preset && !opts.skipTitleLlm) {
    const draft = await createProject({ id, displayName: initialTitle, brandId, format, brief, ...(topicDecision ? { topicDecision } : {}), script: { lines: [] }, shots: [] });
    const { title, source } = await suggestTitle(text, brandName, chat, draft.id);
    const project = title === draft.displayName
      ? draft
      : await writeProject({ ...(await readProject(draft.id)), displayName: title, updatedAt: new Date().toISOString() });
    await appendConfirmedTopic(brandId, { topic: text, title: project.displayName, projectId: project.id, originalTopic: opts.originalTopic, youtubeHeadline: headline });
    return { project, titleSource: source };
  }

  const project = await createProject({ id, displayName: initialTitle, brandId, format, brief, ...(topicDecision ? { topicDecision } : {}), script: { lines: [] }, shots: [] });
  await appendConfirmedTopic(brandId, { topic: text, title: project.displayName, projectId: project.id, originalTopic: opts.originalTopic, youtubeHeadline: headline });
  return { project, titleSource: preset ? "explore" : "fallback" };
}
