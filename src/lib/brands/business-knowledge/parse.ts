/**
 * Deterministic parse for uploaded business research markdown.
 * Purpose: validate structure, extract Section D, check company match. No LLM.
 */
import { StudioError } from "@/lib/comfy/errors";
import { mdSection } from "@/lib/director/profiles";
import type { BrandProfile } from "../brands";

export const HEADINGS = [
  "A. Core Business Profile",
  "B. Audience and Market Intelligence",
  "C. Creative and Content Intelligence",
  "D. AI-Ready Business Knowledge Summary",
  "E. Supporting Sources and Owner Confirmation Checklist",
] as const;

/** Room for identity, audience, creative opportunities, pillars, and restrictions together. */
const MAX_CHARS = 16_000;

/** Extract a ### subsection body (includes the ### heading line). */
export function mdSubSection(section: string, heading: string, prefix = true): string | null {
  const lines = section.split(/\r?\n/);
  const want = `### ${heading}`.toLowerCase();
  const start = lines.findIndex((l) => (prefix ? l.trim().toLowerCase().startsWith(want) : l.trim().toLowerCase() === want));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && /^###\s/.test(l));
  return lines.slice(start, end < 0 ? undefined : end).join("\n").trim();
}

function extractD7(sectionD: string): string {
  return (
    mdSubSection(sectionD, "D.7 Editorial restrictions and verification rules")
    ?? mdSubSection(sectionD, "D.7")
    ?? ""
  ).trim();
}

/** Section D body from a full report (between ## D and ## E). */
export function extractSectionD(markdown: string): string {
  const d = mdSection(markdown, HEADINGS[3]);
  if (!d?.trim()) throw new StudioError("validation", "The report is missing section D, AI-Ready Business Knowledge Summary.");
  return d.trim();
}

export function validateResearchMarkdown(markdown: string, profile: BrandProfile): { sectionD: string } {
  const body = markdown.replace(/^\uFEFF/, "").trim();
  if (body.length < 500) throw new StudioError("validation", "The research file looks too short to be a complete report.");
  for (const h of HEADINGS) {
    const needle = `## ${h}`.toLowerCase();
    if (!body.toLowerCase().includes(needle)) {
      throw new StudioError("validation", `The report is missing required heading: ${h}.`);
    }
  }
  const sectionD = extractSectionD(body);
  const sample = body.slice(0, 8000).toLowerCase();
  const name = profile.name.trim().toLowerCase();
  const host = profile.website?.trim()
    ? (() => {
        try {
          return new URL(profile.website!.startsWith("http") ? profile.website! : `https://${profile.website}`).hostname.replace(/^www\./, "").toLowerCase();
        } catch {
          return "";
        }
      })()
    : "";
  if (name.length >= 3 && !sample.includes(name) && (!host || !sample.includes(host))) {
    throw new StudioError("validation", "This report does not mention the selected company name or website in its opening pages. Check you uploaded the right file.");
  }
  return { sectionD };
}

const BOUNDED_D_ORDER: Array<[string, string]> = [
  ["D.7 Editorial restrictions and verification rules", "D.7"],
  ["D.5 Creative and educational opportunities", "D.5"],
  ["D.6 Content pillars", "D.6"],
  ["D.1 Company and offering", "D.1"],
  ["D.2 Audience segments and motivations", "D.2"],
  ["D.4 Brand voice and positioning", "D.4"],
  ["D.3 Customer journey and objections", "D.3"],
];

/** Bounded text for prompts: prefer D.7, D.5, D.6, then essential context subsections. */
export function boundedKnowledgeText(sectionD: string, max = MAX_CHARS): string {
  const trimmed = sectionD.trim();
  if (trimmed.length <= max) return trimmed;

  const chunks: string[] = [];
  let remaining = max;

  for (const [full, short] of BOUNDED_D_ORDER) {
    const chunk = mdSubSection(trimmed, full) ?? mdSubSection(trimmed, short);
    if (!chunk) continue;
    if (chunk.length + 2 <= remaining) {
      chunks.push(chunk);
      remaining -= chunk.length + 2;
    } else if (remaining > 120) {
      chunks.push(`${chunk.slice(0, remaining - 1)}…`);
      remaining = 0;
      break;
    } else {
      break;
    }
  }

  if (chunks.length) return chunks.join("\n\n").trim();
  const d7 = extractD7(trimmed);
  if (!d7) return trimmed.slice(0, max);
  const restBudget = max - d7.length - 24;
  if (restBudget <= 0) return d7.slice(0, max);
  const without = trimmed.replace(d7, "").trim();
  return `${d7}\n\n${without.slice(0, restBudget)}`.trim();
}

export const KNOWLEDGE_PREAMBLE =
  "SUPPLEMENTAL BUSINESS KNOWLEDGE (context for creative judgment. Hard brand restrictions and studio protocols still win. Creative opportunities and pillars here may widen topic territory; they do not override those restrictions.)";