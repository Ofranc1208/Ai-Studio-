import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { brandTopicRulesText, type BrandProfile } from "@/lib/brands/brands";
import { readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { personalizeResearchPrompt, loadResearchPromptTemplate } from "@/lib/brands/business-knowledge/prompt";
import type { CompanyOverviewDoc } from "./overview";
import type { ResearchAssignment } from "./store";

const TEMPLATE = "docs/reference/prompts/business-deep-research-prompt.md";

/** Injected into Sol user message and should appear in personalized assignment priorities. */
export const STUDIO_CREATIVE_OBJECTIVES = `STUDIO CREATIVE OBJECTIVES (permanent, equal weight for every company):
- Education — interesting subjects, facts, gaps, misconceptions, teaching value without a purchase mindset.
- Entertainment — what audiences enjoy watching and sharing; relatability, emotion, curiosity, play; not a wrapper for product copy.
- Brand awareness — trust and recognition through useful, enjoyable content; natural vs forced integration.

Business profile and editorial rules are BOUNDARIES. Research must still explore diverse creative territories beyond the core transaction.`;

const Out = z
  .object({
    fullPromptMarkdown: z.string().min(500),
    researchFocus: z.array(z.string().min(8).max(200)).min(4).max(12),
  })
  .superRefine((val, ctx) => {
    const blob = val.researchFocus.join(" ").toLowerCase();
    for (const word of ["education", "entertainment", "brand"]) {
      if (!blob.includes(word)) {
        ctx.addIssue({
          code: "custom",
          message: `researchFocus must cover Education, Entertainment, and Brand awareness (missing "${word}")`,
          path: ["researchFocus"],
        });
      }
    }
  });

const SYSTEM = `You are Sol, an experienced creative director preparing a ChatGPT Deep Research assignment for an AI video studio.

You receive:
1) A universal methodology document (required sections A–E and D.1–D.7 must remain in the final prompt).
2) A company overview from website discovery (may include website, inference, and proposed fields).
3) The studio's confirmed brand profile and topic editorial (authoritative constraints—do not contradict).

Your job: teach the researcher to understand the business and audience, then investigate what could make relevant content interesting, entertaining, memorable, educational, and worth sharing—across Education, Entertainment, and Brand awareness equally.

The brand's core transaction (e.g. price comparison, labels, checkout mechanics) is ONE creative territory among many—not the only research agenda.

Output JSON only:
{"fullPromptMarkdown":"...complete assignment the owner pastes into ChatGPT...","researchFocus":["short bullet",...]}

Rules for fullPromptMarkdown:
- Start from the universal methodology text; keep every required heading and D.1–D.7 subsection titles.
- Insert "## Company-specific research priorities" near the top with ### Education, ### Entertainment, ### Brand awareness, and qualitative social creative investigation bullets under Entertainment or its own ### Social creative investigation.
- Replace placeholders {{COMPANY_NAME}}, {{WEBSITE_URL}}, {{GEOGRAPHY}}, {{OWNER_INFORMATION}}, {{RESEARCH_DATE}} with real values.
- Emphasize breadth of creative territories; do not narrow the assignment to operational or regulatory shopping math alone unless the owner asked for that in owner notes.
- Tag strategic recommendations [PROPOSED] inside the assignment where appropriate.
- Never invent traffic statistics or financials.

Rules for researchFocus:
- 4–12 bullets; at least one bullet must clearly address Education, Entertainment, and Brand awareness respectively.`;

function overviewBlock(o: CompanyOverviewDoc): string {
  const rows = [
    ["Identity", o.identity],
    ["Value proposition", o.valueProposition],
    ["Business model", o.businessModel],
    ["Products and services", o.productsAndServices],
    ["Intended audience", o.intendedAudience],
    ["Brand positioning", o.brandPositioning],
    ["Business objective", o.businessObjective],
  ] as const;
  return rows
    .map(([label, f]) => `${label} [${f.basis}]${f.sourceUrl ? ` (${f.sourceUrl})` : ""}: ${f.text}`)
    .join("\n");
}

export async function generateResearchAssignment(
  profile: BrandProfile,
  overview: CompanyOverviewDoc | null,
  chat?: Chat,
): Promise<ResearchAssignment> {
  const website = profile.website?.trim() ?? overview?.website ?? "";
  if (!website) throw new StudioError("validation", "Save the official website before generating the research assignment.");

  const llm = directorLlm("researchAssign");
  if (!llm && !chat) {
    const template = await loadResearchPromptTemplate();
    const text = personalizeResearchPrompt(template, profile);
    return { fullPromptMarkdown: text, researchFocus: [], generatedAt: new Date().toISOString() };
  }

  const ask = chat ?? chatFor(llm!, "researchAssign", { studio: "onboarding" });
  const methodology = await readFile(path.join(process.cwd(), TEMPLATE), "utf8");
  const editorial = await readBrandTopicEditorial(profile.id).catch(() => "");
  const user = [
    STUDIO_CREATIVE_OBJECTIVES,
    "",
    `Company: ${profile.name}`,
    `Website: ${website}`,
    `Geography: ${profile.geography?.trim() || "(not specified)"}`,
    `Owner notes: ${profile.ownerNotes?.trim() || "(none)"}`,
    "",
    "CONFIRMED BRAND PROFILE (boundaries and facts—do not contradict; do not treat as the only topics to research):",
    brandTopicRulesText(profile),
    editorial.trim() ? `\nTOPIC EDITORIAL (Layer B constraints for topics—not the full research agenda):\n${editorial.trim()}` : "",
    overview ? `\nCOMPANY OVERVIEW (discovery):\n${overviewBlock(overview)}` : "\nCOMPANY OVERVIEW: (not confirmed yet — use website and profile only)",
    "\nUNIVERSAL METHODOLOGY (preserve required structure):\n",
    methodology.slice(0, 24_000),
  ].join("\n");

  const raw = await ask(SYSTEM, user);
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new StudioError("validation", "Could not build the research assignment.");
  const parsed = Out.safeParse(JSON.parse(raw.slice(start, end + 1)));
  if (!parsed.success) throw new StudioError("validation", "The research assignment was incomplete. Try again.");
  const date = new Date().toISOString().slice(0, 10);
  let md = parsed.data.fullPromptMarkdown
    .replaceAll("{{RESEARCH_DATE}}", date)
    .replaceAll("{{COMPANY_NAME}}", profile.name.trim())
    .replaceAll("{{WEBSITE_URL}}", website)
    .replaceAll("{{GEOGRAPHY}}", profile.geography?.trim() || "(not specified)")
    .replaceAll("{{OWNER_INFORMATION}}", profile.ownerNotes?.trim() || "(none provided)");
  if (!md.includes("## A. Core Business Profile")) {
    throw new StudioError("validation", "The research assignment must keep section A through E requirements.");
  }
  return { fullPromptMarkdown: md, researchFocus: parsed.data.researchFocus, generatedAt: new Date().toISOString() };
}