/** The AI writer (Terra) drafts story and shots with the brand rules, cast notes and location briefs. Pacing runs inside the Director import. */
import { StudioError } from "@/lib/comfy/errors";
import { importDirector } from "@/lib/director/apply";
import { directorLlm, generateDirector, type DirectorDraft } from "@/lib/director/llm";
import { applyCast } from "./cast";
import { loadProductionContext, writerContext } from "./context";
import { effectiveApproval } from "@/lib/quality/approval";
import { scriptPins } from "./script-review";
import { scriptText } from "./story";
import { readProject, writeProject } from "./store";

export type WriteStoryResult = { draft: DirectorDraft; summary: unknown; paced: string[] };

/** The facts block the writer gets: owner notes, own script, then brand/cast/locations. */
export async function storyFacts(projectId: string): Promise<string> {
  const p = await readProject(projectId);
  const own = scriptText(p.script.lines);
  const roles = Object.fromEntries(p.cast.map((c) => [c.actorId, c.role]));
  return [
    p.objective ? `NOTES FROM THE OWNER: ${p.objective}` : "",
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
  if (!directorLlm() && generate === generateDirector) throw new StudioError("validation", "The AI writer is not connected on this computer. Type or paste your own script instead.");
  const p = await readProject(projectId);
  const subject = p.brief.topic.trim();
  if (subject.length < 3) throw new StudioError("validation", "Describe your video first.");
  const draft = await generate({ projectId, subject, facts: await storyFacts(projectId), profile: p.style?.profile ?? null, brandId: p.brandId ?? null, topic: subject });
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
