/** Start a project from one sentence: a short auto title (Luna, cheap) and three topic ideas per brand. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { brandSlug } from "@/lib/brands/brands";
import { createProject, projectExists } from "./store";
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

export async function suggestTitle(idea: string, brandName: string, chat?: Chat): Promise<{ title: string; source: "luna" | "fallback" }> {
  const llm = directorLlm("topics");
  const ask = chat ?? (llm ? chatFor(llm, "topics") : null);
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

async function excerpt(rel: string, max: number): Promise<string> {
  try {
    return (await readFile(path.join(process.cwd(), "docs", "reference", rel), "utf8")).slice(0, max);
  } catch {
    return "";
  }
}

export type IdeasResult = { ideas: string[]; source: "luna" | "off" | "error"; note?: string };

/** Three topic ideas for one brand, from the brand rules, the topic-selection notes and the writer pack. */
export async function suggestIdeas(brandName: string, existingTitles: string[], chat?: Chat, brandProfileText = ""): Promise<IdeasResult> {
  const llm = directorLlm("topics");
  const ask = chat ?? (llm ? chatFor(llm, "topics") : null);
  if (!ask) return { ideas: [], source: "off", note: "Ideas need the AI writer, which is switched off. Type your own idea instead." };
  const [brandDoc, topicDoc, pack] = await Promise.all([excerpt("07-brand-and-claims.md", 3500), excerpt("05-topic-selection.md", 2500), excerpt("WRITER_PACK.md", 3500)]);
  const system = `You suggest topics for 45-second vertical (9:16) videos for ONE brand. Follow the brand profile first, then the brand rules and writing reference below. Each idea: one plain sentence (max 18 words), one question or story for one audience, concrete and visual, no medical claims, no hype. Make the three ideas clearly different from each other and from the existing titles. Reply with JSON only: {"ideas":["...","...","..."]}
${brandProfileText ? `
BRAND PROFILE (highest priority)
${brandProfileText}
` : ""}
BRAND RULES
${brandDoc}

TOPIC SELECTION
${topicDoc}

WRITER PACK (hard rules)
${pack}`;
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
  const { title, source } = await suggestTitle(text, brandName, chat);
  const base = brandSlug(title).slice(0, 50) || "new-project";
  let id = base;
  for (let n = 2; await projectExists(id); n++) {
    if (n > 50) throw new StudioError("validation", "Too many projects with that name; try different words.");
    id = `${base}-${n}`;
  }
  const project = await createProject({
    id,
    displayName: title,
    brandId,
    format: { durationS: 45, width: 1080, height: 1920, fps: 30, maxCutS: 3 },
    brief: { topic: text },
    script: { lines: [] },
    shots: [],
  });
  return { project, titleSource: source };
}
