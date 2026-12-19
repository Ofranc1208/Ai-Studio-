/** The AI writer (Terra) drafts story and shots with the brand rules, cast notes and location briefs. Pacing runs inside the Director import. */
import { StudioError } from "@/lib/comfy/errors";
import { importDirector } from "@/lib/director/apply";
import { directorLlm, generateDirector, type DirectorDraft } from "@/lib/director/llm";
import { applyCast } from "./cast";
import { loadProductionContext, writerContext } from "./context";
import { effectiveApproval } from "@/lib/quality/approval";
import { scriptPins } from "./script-review";
import { scriptText } from "./story";
import { intentBlock, productionIntent, storyState } from "./production-intent";
import { readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { legacyDraftRefusal } from "./legacy-draft";
import { readProject, writeProject } from "./store";

export type WriteStoryResult = { draft: DirectorDraft; summary: unknown; paced: string[] };

/** The selected title stays the title. Only a story the owner kept or marked is the narrative to film. */
export function productionNarrative(p: { brief: { topic: string }; topicDecision?: { originalTopic?: string; storyOrigin?: "model" | "owner" } | null }): { title: string; story: string; subject: string } {
  const state = storyState(p);
  return { title: state.title, story: state.approved ? state.story : "", subject: (state.approved ? state.story : "") || state.title };
}

/** The facts block the writer gets. Each input keeps its own name. The story is not shortened. */
export async function storyFacts(projectId: string): Promise<string> {
  const p = await readProject(projectId);
  const intent = await productionIntent(projectId);
  const editorial = p.brandId ? await readBrandTopicEditorial(p.brandId) : "";
  const own = scriptText(p.script.lines);
  const roles = Object.fromEntries(p.cast.map((c) => [c.actorId, c.role]));
  const objective = p.objective.trim();
  const separateObjective = objective && objective !== intent.centralMessage ? `PROJECT OBJECTIVE: ${objective}` : "";
  return [
    intentBlock(intent, editorial),
    separateObjective,
    own ? (effectiveApproval(p.script.approval, scriptPins(p)).status === "approved"
      ? `APPROVED SCREENPLAY. Copy these lines exactly. Do not rewrite, shorten or replace them. Build the shots around them:\n${own}`
      : `THE OWNER ALREADY WROTE THIS SCRIPT. Keep these lines as the narration and build the shots around them:\n${own}`) : "",
    writerContext(await loadProductionContext(p), roles),
  ].filter(Boolean).join("\n\n");
}

/** The writer sometimes puts a note where a REFERENCE file belongs; the cast master replaces that input anyway, so use the placeholder path. */
export function fixReferences(text: string): string {
  return text.replace(/^(REFERENCE:[ \t]*)(?![ \t]|(?:file|scene)\s)(.*)$/gim, (_m, k: string) => `${k}file refs/cast-master.png`);
}

export async function writeStory(projectId: string, generate: typeof generateDirector = generateDirector): Promise<WriteStoryResult> {
  const p = await readProject(projectId);
  const refused = legacyDraftRefusal(p);
  if (refused) throw new StudioError("validation", refused);
  if (!directorLlm() && generate === generateDirector) throw new StudioError("validation", "The AI writer is not connected on this computer. Type or paste your own script instead.");
  const narrative = productionNarrative(p);
  const state = storyState(p);
  if (narrative.subject.length < 3) throw new StudioError("validation", "Describe your video first.");
  const draft = await generate({ projectId, subject: narrative.subject, facts: await storyFacts(projectId), profile: p.style?.profile ?? null, brandId: p.brandId ?? null, topic: [state.title, state.story].filter(Boolean).join("\n") });
  const r = await importDirector(projectId, fixReferences(draft.text), { dryRun: false });
  if (!r.ok) throw new StudioError("validation", `The writer's draft had problems: ${r.doc.errors.slice(0, 3).join("; ")}`);
  const latest = await readProject(projectId);
  // importDirector may carry the writer's own brand guess; the project's chosen brand, cast and locations win.
  // Pacing already ran inside importDirectorDoc.
  const kept = applyCast({ ...latest, displayName: p.displayName, brandId: p.brandId ?? latest.brandId, locations: p.locations }).project;
  await writeProject(kept);
  const paced = latest.history.filter((h) => h.event === "paced").at(-1)?.detail?.split("; ").filter(Boolean) ?? [];
  return { draft, summary: r.summary, paced };
}
