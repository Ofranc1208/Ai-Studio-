/**
 * Personalize the universal Deep Research prompt (string replace only).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import type { BrandProfile } from "../brands";

const TEMPLATE = "docs/reference/prompts/business-deep-research-prompt.md";

export async function loadResearchPromptTemplate(): Promise<string> {
  try {
    const raw = await readFile(path.join(process.cwd(), TEMPLATE), "utf8");
    if (!raw.trim()) throw new StudioError("validation", "The business research prompt template is empty.");
    return raw.replace(/^\uFEFF/, "").trim();
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError("validation", "The business research prompt template could not be read.");
  }
}

export function personalizeResearchPrompt(template: string, profile: BrandProfile): string {
  const website = profile.website?.trim() ?? "";
  if (!website) throw new StudioError("validation", "Save the official website on this profile before copying the research prompt.");
  return template
    .replaceAll("{{COMPANY_NAME}}", profile.name.trim())
    .replaceAll("{{WEBSITE_URL}}", website)
    .replaceAll("{{OWNER_INFORMATION}}", profile.ownerNotes?.trim() || "(none provided)")
    .replaceAll("{{GEOGRAPHY}}", profile.geography?.trim() || "(not specified)")
    .replaceAll("{{RESEARCH_DATE}}", new Date().toISOString().slice(0, 10));
}