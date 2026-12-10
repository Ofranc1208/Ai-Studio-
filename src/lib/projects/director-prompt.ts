/**
 * The full Director prompt for the manual workflow (copy into ChatGPT, paste the
 * blocks back). Same system text the API writer gets (llm.ts writerSystemPrompt),
 * followed by the brief and, for a project, its facts (brand, cast, locations).
 */
import { writerSystemPrompt } from "@/lib/director/llm";
import { directorContext } from "@/lib/director/profiles";
import { readProject } from "./store";
import { productionNarrative, storyFacts } from "./write-story";

export type ManualPromptInput = { projectId?: string; subject?: string; facts?: string; profile?: string | null; brandId?: string | null };

export async function manualDirectorPrompt(input: ManualPromptInput): Promise<{ profile: string; maxCutS: number; text: string }> {
  let { subject = "", facts = "", profile = null, brandId = null } = input;
  if (input.projectId) {
    const p = await readProject(input.projectId);
    subject = subject.trim() || productionNarrative(p).subject;
    facts = [facts.trim(), await storyFacts(p.id)].filter(Boolean).join("\n\n");
    profile = profile ?? p.style?.profile ?? null;
    brandId = brandId ?? p.brandId ?? null;
  }
  const ctx = await directorContext({ profile, brandId, topic: subject });
  const system = await writerSystemPrompt({}, ctx);
  const brief = `SUBJECT: ${subject.trim() || "[write the premise, product or topic here]"}\nAPPROVED FACTS / ASSETS: ${facts.trim() || "NONE"}`;
  return { profile: ctx.profile, maxCutS: ctx.maxCutS, text: `${system}\n\n---\n\n${brief}` };
}
