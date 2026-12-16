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

/** Cap for the facts-only runtime block (D.1, D.2, D.4, D.7 owner/official paragraphs only). */
const MAX_CHARS = 16_000;

const RUNTIME_D_SUBSECTIONS: Array<[string, string]> = [
  ["D.1 Company and offering", "D.1"],
  ["D.2 Audience segments and motivations", "D.2"],
  ["D.4 Brand voice and positioning", "D.4"],
  ["D.7 Editorial restrictions and verification rules", "D.7"],
];

const OWNER_OFFICIAL = /^\[(OWNER|OFFICIAL)/i;

/** Lines tagged [OWNER] or [OFFICIAL] inside a ### subsection body. */
function ownerOfficialBody(subsection: string): string {
  const lines = subsection.split(/\r?\n/);
  const heading = lines[0] ?? "";
  const kept = lines.slice(1).map((line) => line.trim()).filter((line) => line && OWNER_OFFICIAL.test(line));
  if (!kept.length) return "";
  return `${heading}\n\n${kept.join("\n")}`.trim();
}

export const RUNTIME_FACTS_HEADER =
  "COMPANY FACTS (owner-confirmed and official research only. The creative mission is the BRAND TOPIC EDITORIAL.)";

/** Owner-confirmed verification rules only (D.7). Not the company profile, audience, or creative mission. */
export function safeguardsFromSectionD(sectionD: string): string {
  const chunk = mdSubSection(sectionD, "D.7 Editorial restrictions and verification rules") ?? mdSubSection(sectionD, "D.7");
  if (!chunk) return "";
  return ownerOfficialBody(chunk);
}

/** Section D text for Studio prompts: facts subsections only, no creative pillars or proposed research. */
export function runtimeFactsFromSectionD(sectionD: string, max = MAX_CHARS): string {
  const parts: string[] = [];
  for (const [full, short] of RUNTIME_D_SUBSECTIONS) {
    const chunk = mdSubSection(sectionD, full) ?? mdSubSection(sectionD, short);
    if (!chunk) continue;
    const body = ownerOfficialBody(chunk);
    if (body) parts.push(body);
  }
  const text = parts.join("\n\n").trim();
  if (!text) return "";
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/** Extract a ### subsection body (includes the ### heading line). */
export function mdSubSection(section: string, heading: string, prefix = true): string | null {
  const lines = section.split(/\r?\n/);
  const want = `### ${heading}`.toLowerCase();
  const start = lines.findIndex((l) => (prefix ? l.trim().toLowerCase().startsWith(want) : l.trim().toLowerCase() === want));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && /^###\s/.test(l));
  return lines.slice(start, end < 0 ? undefined : end).join("\n").trim();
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
