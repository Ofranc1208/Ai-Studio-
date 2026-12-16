/**
 * One reading of the inputs a Master Brief run is allowed to see.
 * Purpose: load the story, title, concern, brand name, safeguards, and protocol once.
 * Inputs: the project as it was at the start of the run, and an optional concern override.
 * Outputs: a snapshot. Question generation, the budget estimate, and synthesis all use it.
 * Dependencies: brief.ts for the protocol file, the brand profile, and the story record.
 * Side effects: reads those files. Does not write.
 * Consumers: research.ts.
 * Must not: load protocols 05 or 12, company research beyond the owner-confirmed safeguards, or call a model.
 * Tests: research.test.ts.
 */
import { approvedSafeguardsBlock } from "@/lib/brands/business-knowledge";
import type { BrandProfile } from "@/lib/brands/brands";
import { ownerConfirmedBrandProfile, readBrandProfile } from "@/lib/brands/store";
import { credibilityNoteForProject } from "@/lib/stories/store";
import { storyState } from "../production-intent";
import type { Project } from "../schema";
import { loadResearchParts } from "./brief";

export type ResearchContext = {
  project: Project;
  projectId: string;
  now: string;
  story: string;
  storyApproved: boolean;
  ownerDirection: string;
  concern: string;
  brandName: string;
  brandContext: string;
  safeguards: string;
  protocol: string;
  searchPrompt: string;
  readPrompt: string;
  followPrompt: string;
  reviewPrompt: string;
  decisionId: string;
};

export function researchInputs(ctx: ResearchContext): {
  topic: string;
  original: string;
  storyApproved: boolean;
  ownerDirection: string;
  brandName: string;
  brandContext: string;
  credibilityNote: string;
  safeguards: string;
} {
  return {
    topic: ctx.project.brief.topic,
    original: ctx.story,
    storyApproved: ctx.storyApproved,
    ownerDirection: ctx.ownerDirection,
    brandName: ctx.brandName,
    brandContext: ctx.brandContext,
    credibilityNote: ctx.concern,
    safeguards: ctx.safeguards,
  };
}

/** Profile fields the brief may see. Draft text stays labeled. Missing fields stay missing. */
export function brandBriefContext(profile: Pick<BrandProfile, "status" | "whatItIs" | "audience" | "tone" | "dontRules"> | null): string {
  if (!profile) return "";
  const lines = [
    profile.whatItIs.trim() ? `Purpose: ${profile.whatItIs.trim()}` : "",
    profile.audience.trim() ? `Audience: ${profile.audience.trim()}` : "",
    profile.tone.trim() ? `Tone: ${profile.tone.trim()}` : "",
    profile.dontRules.length ? `Restrictions: ${profile.dontRules.join("; ")}.` : "",
  ].filter(Boolean);
  if (!lines.length) return "";
  const notice = profile.status === "confirmed" ? "" : "This brand profile is not confirmed. Do not invent details that are not written here.";
  const text = [notice, ...lines].filter(Boolean).join("\n");
  return text.length <= 1_600 ? text : `${text.slice(0, 1_600).trim()} [shortened]`;
}

/** Read every brief input once. Callers pass this object through; they do not load the files again. */
export async function prepareResearchContext(project: Project, now: string, credibilityNote?: string, revisionNote?: string): Promise<ResearchContext> {
  const narrative = storyState(project);
  const given = credibilityNote?.replace(/\s+/g, " ").trim() ?? "";
  const concern = (given || await credibilityNoteForProject(project.id, project.brief.topic)).slice(0, 600);
  const revision = revisionNote?.replace(/\s+/g, " ").trim().slice(0, 600) ?? "";
  const profile = project.brandId ? await readBrandProfile(project.brandId).catch(() => null) : null;
  const safeguards = project.brandId ? (await approvedSafeguardsBlock(project.brandId))?.trim() ?? "" : "";
  const parts = await loadResearchParts();
  return {
    project,
    projectId: project.id,
    now,
    story: narrative.story,
    storyApproved: narrative.approved,
    ownerDirection: [narrative.ownerDirection, revision ? `REVISION NOTE:\n${revision}` : ""].filter(Boolean).join("\n\n"),
    concern,
    brandName: profile?.name || project.brandId || "",
    brandContext: project.brandId ? brandBriefContext(await ownerConfirmedBrandProfile(project.brandId)) : "",
    safeguards,
    protocol: parts.brief,
    searchPrompt: parts.search,
    readPrompt: parts.read,
    followPrompt: parts.follow,
    reviewPrompt: parts.review,
    decisionId: project.topicDecision?.decisionId ?? "",
  };
}
