/** Start a project from one sentence: a short auto title (Luna, cheap) and three topic ideas per brand. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { chatFor, directorLlm, writerPack, type Chat } from "@/lib/director/llm";
import { directorContext, mdSection, PROFILE_MAX_CUT_S, resolveProfile } from "@/lib/director/profiles";
import { brandSlug } from "@/lib/brands/brands";
import { createProject, projectExists, readProject, writeProject } from "./store";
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
  const parts: [string, string][] = [
    ["TOPIC SELECTION", topicText],
    ["HARD RULES", pick(pack, "0.", true)],
    ["SHORT-FORM STANDARD", pick(pack, "2.", true)],
    ["HOOKS", pick(pack, "4.", true)],
    ["PROFILE AND BRAND RULES", ctx.text],
  ];
  return { text: parts.filter(([, t]) => t).map(([h, t]) => `${h}\n${t}`).join("\n\n"), profile: ctx.profile };
}

export type IdeasResult = { ideas: string[]; source: "luna" | "off" | "error"; note?: string };

/** Three topic ideas for one brand, from the brand profile, the topic-selection notes, the pack's key sections and the brand's production profile. */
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

/** Create a project from the idea alone. The title is automatic and can be renamed any time. */
export async function startProject(idea: string, brandId: string, brandName: string, chat?: Chat): Promise<{ project: Project; titleSource: "luna" | "fallback" }> {
  const text = idea.replace(/\s+/g, " ").trim().slice(0, 500);
  if (text.length < 3) throw new StudioError("validation", "Tell me what the video is about (a few words is enough).");
  // The project exists before the title call so that call is charged to this video, not to general brainstorming.
  const base = brandSlug(fallbackTitle(text)).slice(0, 50) || "new-project";
  let id = base;
  for (let n = 2; await projectExists(id); n++) {
    if (n > 50) throw new StudioError("validation", "Too many projects with that name; try different words.");
    id = `${base}-${n}`;
  }
  const draft = await createProject({
    id,
    displayName: fallbackTitle(text),
    brandId,
    format: { durationS: 45, width: 1080, height: 1920, fps: 30, maxCutS: PROFILE_MAX_CUT_S[resolveProfile({ brandId })] },
    brief: { topic: text },
    script: { lines: [] },
    shots: [],
  });
  const { title, source } = await suggestTitle(text, brandName, chat, draft.id);
  if (title === draft.displayName) return { project: draft, titleSource: source };
  const project = await writeProject({ ...(await readProject(draft.id)), displayName: title, updatedAt: new Date().toISOString() });
  return { project, titleSource: source };
}
