/** Guided topic exploration and starting a project (Luna topics job). Public entry for homepage flows. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod/v4";
import { StudioError } from "@/lib/comfy/errors";
import { topicLinesForExplore, appendConfirmedTopic, normalizeTopicText } from "@/lib/brands/topic-history";
import { chatFor, directorLlm, writerPack, type Chat } from "@/lib/director/llm";
import { directorContext, mdSection, PROFILE_MAX_CUT_S, resolveProfile } from "@/lib/director/profiles";
import { brandSlug } from "@/lib/brands/brands";
import { parseCard } from "@/lib/knowledge/cards";
import { createProject, listProjects, projectExists, readProject, writeProject } from "./store";
import type { Project } from "./schema";

const STOP_LEAD = /^(please\s+)?(make|create|write|do|give me|i want|i would like|i'd like|let's make|lets make)?\s*(me\s+)?(a|an|the)?\s*(short\s+|quick\s+|45[- ]second\s+)?(video|clip|reel|short)?\s*(about|on|for|that explains|explaining|showing)?\s*/i;

function titleCase(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}

/** Trimmed version of the idea: no "make a video about", first ~7 words, no trailing punctuation. */
export function fallbackTitle(idea: string): string {
  const cleaned = idea.replace(/\s+/g, " ").trim().replace(STOP_LEAD, "").trim();
  const words = (cleaned || idea.trim()).split(" ").slice(0, 7).join(" ");
  const t = words.replace(/[\s.,;:!?\-–—"'“”]+$/g, "").slice(0, 60).trim();
  return titleCase(t) || "New project";
}

/** Make a model reply safe to use as a title: one line, no quotes or labels, <= 60 chars; "" if unusable. */
export function cleanTitle(raw: string): string {
  const line = raw.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? "";
  const t = line.replace(/^(title|name)\s*[:\-–]\s*/i, "").replace(/^["'“”`*#\s]+|["'“”`*\s]+$/g, "").replace(/[\s.!]+$/g, "");
  if (t.length < 2) return "";
  return t.length > 60 ? t.slice(0, 60).replace(/\s+\S*$/, "") : t;
}

/** Pull up to 3 idea sentences out of a model reply (JSON {"ideas":[..]} or a plain list). */
export function parseIdeas(raw: string): string[] {
  const clean = (s: string) => s.replace(/^[\s\-*\d.)]+/, "").replace(/^["“]+|["”]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 200);
  const m = raw.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const j = JSON.parse(m[0]) as { ideas?: unknown };
      if (Array.isArray(j.ideas)) return j.ideas.filter((x): x is string => typeof x === "string").map(clean).filter((s) => s.length > 5).slice(0, 3);
    } catch {
      // fall through to the plain-list reading
    }
  }
  return raw.split(/\r?\n/).map(clean).filter((s) => s.length > 5).slice(0, 3);
}

const ExploreSchema = z.object({
  assessment: z.string().min(1),
  dimensions: z.object({
    brandFit: z.string().optional(),
    audienceFit: z.string().optional(),
    clarity: z.string().optional(),
    originality: z.string().optional(),
    hookPotential: z.string().optional(),
    visualPotential: z.string().optional(),
    shortFormFit: z.string().optional(),
    audienceValue: z.string().optional(),
  }).optional(),
  recommendation: z.enum(["keep", "revise"]),
  alternatives: z.array(z.object({ topic: z.string(), why: z.string() })),
  suggestedTitle: z.string().min(1),
});

export type ExploreResult = {
  assessment: string;
  dimensions: NonNullable<z.infer<typeof ExploreSchema>["dimensions"]>;
  recommendation: "keep" | "revise";
  alternatives: Array<{ topic: string; why: string }>;
  suggestedTitle: string;
  source: "luna" | "off" | "error";
  note?: string;
};

export function parseExplore(raw: string): ExploreResult | null {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]) as unknown;
    const parsed = ExploreSchema.safeParse(j);
    if (!parsed.success) return null;
    const o = parsed.data;
    const alternatives = o.alternatives
      .map((a) => ({ topic: a.topic.replace(/\s+/g, " ").trim().slice(0, 500), why: a.why.replace(/\s+/g, " ").trim().slice(0, 300) }))
      .filter((a) => a.topic.length > 5 && a.why.length > 3)
      .slice(0, 3);
    const title = cleanTitle(o.suggestedTitle) || fallbackTitle(o.assessment);
    return {
      assessment: o.assessment.replace(/\s+/g, " ").trim().slice(0, 1200),
      dimensions: o.dimensions ?? {},
      recommendation: o.recommendation,
      alternatives: o.recommendation === "keep" ? alternatives.slice(0, 0) : alternatives,
      suggestedTitle: title,
      source: "luna",
    };
  } catch {
    return null;
  }
}

const TITLE_SYSTEM = "You name short vertical videos. Reply with ONLY a title: 2 to 6 words, a natural grammatical headline (for example: The Sunny Window Myth, or Is Fish Oil Worth It), no quotes, no trailing punctuation. Do not include the brand name unless it is the topic.";

export async function suggestTitle(idea: string, brandName: string, chat?: Chat, projectId?: string): Promise<{ title: string; source: "luna" | "fallback" }> {
  const llm = directorLlm("topics");
  const scope = projectId ? { projectId } : { studio: "topics" as const };
  const ask = chat ?? (llm ? chatFor(llm, "topics", scope) : null);
  if (ask) {
    try {
      const t = cleanTitle(await ask(TITLE_SYSTEM, `Brand: ${brandName}\nIdea: ${idea}`));
      if (t) return { title: t, source: "luna" };
    } catch {
      // fall back below: starting a project must never depend on the writer being up
    }
  }
  return { title: fallbackTitle(idea), source: "fallback" };
}

async function referenceDoc(rel: string): Promise<string> {
  try {
    return await readFile(path.join(process.cwd(), "docs", "reference", rel), "utf8");
  } catch {
    return "";
  }
}

async function topicCardBullets(): Promise<string> {
  try {
    const text = await readFile(path.join(process.cwd(), "docs", "knowledge", "cards", "topic.md"), "utf8");
    return parseCard(text, "topic.md").body;
  } catch {
    return "";
  }
}

/**
 * The reference text an idea suggester needs, chosen by section (not by a character
 * cut): topic process, patterns and score; the pack's hard rules, short-form
 * standard and hooks; this brand's profile and subject/brand rules. The supplement
 * topic bank is included only when the health rules apply.
 */
export async function ideaReference(brandId?: string | null): Promise<{ text: string; profile: string }> {
  const [topic, pack] = await Promise.all([referenceDoc("05-topic-selection.md"), writerPack().catch(() => "")]);
  const ctx = await directorContext({ brandId });
  const pick = (md: string, h: string, prefix = false) => mdSection(md, h, prefix) ?? "";
  const topicText = [
    pick(topic, "Process"),
    `Patterns: ${pick(topic, "Candidate patterns")}`,
    `Score: ${pick(topic, "The 10-point topic score", true)}`,
    ctx.health ? pick(topic, "Oscar's existing topic bank") : "",
  ].filter(Boolean).join("\n\n");
  const card = await topicCardBullets();
  const parts: [string, string][] = [
    ["TOPIC SELECTION", topicText],
    ...(card ? [["TOPIC PREMISE (card)", card] as [string, string]] : []),
    ["HARD RULES", pick(pack, "0.", true)],
    ["SHORT-FORM STANDARD", pick(pack, "2.", true)],
    ["HOOKS", pick(pack, "4.", true)],
    ["PROFILE AND BRAND RULES", ctx.text],
  ];
  return { text: parts.filter(([, t]) => t).map(([h, t]) => `${h}\n${t}`).join("\n\n"), profile: ctx.profile };
}

export type IdeasResult = { ideas: string[]; source: "luna" | "off" | "error"; note?: string };

/** Legacy cold-start helper (tests); homepage uses exploreTopic instead. */
export async function suggestIdeas(brandName: string, existingTitles: string[], chat?: Chat, brandProfileText = "", brandId?: string | null): Promise<IdeasResult> {
  const llm = directorLlm("topics");
  const ask = chat ?? (llm ? chatFor(llm, "topics", { studio: "topics" }) : null);
  if (!ask) return { ideas: [], source: "off", note: "Ideas need the AI writer, which is switched off. Type your own idea instead." };
  const ref = await ideaReference(brandId ?? brandSlug(brandName));
  const system = `You suggest topics for short vertical (9:16) videos (production profile: ${ref.profile}) for ONE brand. Follow the brand profile first, then the rules and writing reference below. Each idea: one plain sentence (max 18 words), one question or story for one audience, concrete and visual, no unsupported claims, no hype. Make the three ideas clearly different from each other and from the existing titles. Reply with JSON only: {"ideas":["...","...","..."]}
${brandProfileText ? `
BRAND PROFILE (highest priority)
${brandProfileText}
` : ""}
${ref.text}`;
  try {
    const ideas = parseIdeas(await ask(system, `Brand: ${brandName}\nExisting project titles (do not repeat): ${existingTitles.slice(0, 12).join("; ") || "none"}`));
    if (!ideas.length) return { ideas: [], source: "error", note: "Could not get ideas just now. Type your own." };
    return { ideas, source: "luna" };
  } catch {
    return { ideas: [], source: "error", note: "Could not reach the writer just now. Type your own idea." };
  }
}

/** Topics already used for this brand (history file + live projects). */
export async function usedTopicsForBrand(brandId: string): Promise<string[]> {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (t: string) => {
    const key = normalizeTopicText(t);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(t.replace(/\s+/g, " ").trim());
  };
  for (const line of await topicLinesForExplore(brandId)) add(line);
  for (const p of await listProjects()) {
    if (p.brandId !== brandId) continue;
    if (p.brief?.topic?.trim()) add(p.brief.topic);
  }
  return out.slice(0, 24);
}

/** Evaluate the owner's topic; model advises, owner decides. No project is created. */
export async function exploreTopic(
  idea: string,
  brandName: string,
  brandId: string,
  brandProfileText = "",
  chat?: Chat,
): Promise<ExploreResult> {
  const text = idea.replace(/\s+/g, " ").trim().slice(0, 500);
  if (text.length < 3) throw new StudioError("validation", "Tell me what the video is about (a few words is enough).");
  const llm = directorLlm("topics");
  const ask = chat ?? (llm ? chatFor(llm, "topics", { studio: "topics" }) : null);
  if (!ask) {
    return {
      assessment: "",
      dimensions: {},
      recommendation: "keep",
      alternatives: [],
      suggestedTitle: fallbackTitle(text),
      source: "off",
      note: "Explore needs the AI writer, which is switched off. You can still confirm with a working title from your words.",
    };
  }
  const used = await usedTopicsForBrand(brandId);
  const ref = await ideaReference(brandId);
  const system = `You help an owner pick ONE topic for a short vertical (9:16) video (production profile: ${ref.profile}) for ONE brand. The owner typed a topic. Evaluate it honestly.

Judge: brand relevance, audience relevance, clarity, originality, potential opening hook, visual storytelling opportunities, suitability for a short video, potential audience value.

Reply with JSON only:
{
  "assessment": "2-4 concise sentences on the owner's topic",
  "dimensions": {
    "brandFit": "one short phrase",
    "audienceFit": "one short phrase",
    "clarity": "one short phrase",
    "originality": "one short phrase",
    "hookPotential": "one short phrase",
    "visualPotential": "one short phrase",
    "shortFormFit": "one short phrase",
    "audienceValue": "one short phrase"
  },
  "recommendation": "keep" or "revise",
  "alternatives": [{"topic": "full sentence", "why": "one sentence"}],
  "suggestedTitle": "2-6 word headline for the owner's topic if they keep it"
}

Rules:
- If the topic is already strong, set recommendation to "keep" and alternatives to [] (do not invent three).
- If revise, give 1-3 meaningful alternatives only; each must differ from the owner topic and from used topics.
- suggestedTitle names the owner's current topic unless they clearly should switch (then name the best alternative).
- No unsupported medical claims; follow brand rules first.

${brandProfileText ? `BRAND PROFILE (highest priority)\n${brandProfileText}\n` : ""}
${ref.text}`;
  const user = `Brand: ${brandName}
Owner topic: ${text}
Topics already used for this brand (do not repeat or paraphrase closely):
${used.length ? used.map((t) => `- ${t}`).join("\n") : "(none yet)"}`;
  try {
    const parsed = parseExplore(await ask(system, user));
    if (!parsed) {
      return {
        assessment: "",
        dimensions: {},
        recommendation: "keep",
        alternatives: [],
        suggestedTitle: fallbackTitle(text),
        source: "error",
        note: "Could not read the writer's reply. Try again or confirm with your own title.",
      };
    }
    if (parsed.recommendation === "keep") parsed.alternatives = [];
    return parsed;
  } catch {
    return {
      assessment: "",
      dimensions: {},
      recommendation: "keep",
      alternatives: [],
      suggestedTitle: fallbackTitle(text),
      source: "error",
      note: "Could not reach the writer just now. Try again or confirm without explore.",
    };
  }
}

export type StartProjectOptions = { chat?: Chat; displayName?: string; skipTitleLlm?: boolean };

/** Create a project after owner confirmation. Title from explore when provided (no second Luna title call). */
export async function startProject(
  idea: string,
  brandId: string,
  brandName: string,
  opts: StartProjectOptions = {},
): Promise<{ project: Project; titleSource: "luna" | "fallback" | "explore" }> {
  const chat = opts.chat;
  const text = idea.replace(/\s+/g, " ").trim().slice(0, 500);
  if (text.length < 3) throw new StudioError("validation", "Tell me what the video is about (a few words is enough).");

  const preset = opts.displayName ? cleanTitle(opts.displayName) : "";
  const initialTitle = preset || fallbackTitle(text);

  const base = brandSlug(initialTitle).slice(0, 50) || "new-project";
  let id = base;
  for (let n = 2; await projectExists(id); n++) {
    if (n > 50) throw new StudioError("validation", "Too many projects with that name; try different words.");
    id = `${base}-${n}`;
  }

  let titleSource: "luna" | "fallback" | "explore" = preset ? "explore" : "fallback";
  let displayName = initialTitle;

  if (!preset && !opts.skipTitleLlm) {
    const draft = await createProject({
      id,
      displayName: initialTitle,
      brandId,
      format: { durationS: 45, width: 1080, height: 1920, fps: 30, maxCutS: PROFILE_MAX_CUT_S[resolveProfile({ brandId })] },
      brief: { topic: text },
      script: { lines: [] },
      shots: [],
    });
    const { title, source } = await suggestTitle(text, brandName, chat, draft.id);
    titleSource = source;
    displayName = title;
    const project = title === draft.displayName
      ? draft
      : await writeProject({ ...(await readProject(draft.id)), displayName: title, updatedAt: new Date().toISOString() });
    await appendConfirmedTopic(brandId, { topic: text, title: displayName, projectId: project.id });
    return { project, titleSource };
  }

  const project = await createProject({
    id,
    displayName,
    brandId,
    format: { durationS: 45, width: 1080, height: 1920, fps: 30, maxCutS: PROFILE_MAX_CUT_S[resolveProfile({ brandId })] },
    brief: { topic: text },
    script: { lines: [] },
    shots: [],
  });
  await appendConfirmedTopic(brandId, { topic: text, title: displayName, projectId: project.id });
  return { project, titleSource };
}