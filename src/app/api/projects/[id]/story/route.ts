import { NextResponse } from "next/server";
import { z } from "zod";
import { importDirector } from "@/lib/director/apply";
import { directorLlm, generateDirector } from "@/lib/director/llm";
import { StudioError } from "@/lib/comfy/errors";
import { errorResponse } from "@/lib/http/responses";
import { applyCast } from "@/lib/projects/cast";
import { addMissingShots, saveStory, scriptText } from "@/lib/projects/story";
import { readProject, writeProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";
export const maxDuration = 900;

const Save = z.object({ topic: z.string().max(4000).optional(), hook: z.string().max(1000).optional(), notes: z.string().max(8000).optional(), script: z.string().max(60_000).optional() }).strict();
const Action = z.object({ action: z.enum(["write", "shots"]) });

/** Save the brief, hook, notes and the plain-text script (one spoken line per row). */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    return NextResponse.json({ project: await saveStory((await context.params).id, Save.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error);
  }
}

/** write: the AI writer drafts story and shots from the brief (keeps a script you already wrote); shots: one quick shot per script line that has none. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { action } = Action.parse(await request.json());
    if (action === "shots") {
      const r = await addMissingShots(id);
      return NextResponse.json({ added: r.added, project: r.project });
    }
    if (!directorLlm()) throw new StudioError("validation", "The AI writer is not connected on this computer. Type or paste your own script instead.");
    const p = await readProject(id);
    const subject = p.brief.topic.trim();
    if (subject.length < 3) throw new StudioError("validation", "Describe your video first.");
    const own = scriptText(p.script.lines);
    const facts = [p.objective ? `NOTES FROM THE OWNER: ${p.objective}` : "", own ? `THE OWNER ALREADY WROTE THIS SCRIPT. Keep these lines as the narration (light fixes only) and build the shots around them:\n${own}` : ""].filter(Boolean).join("\n\n");
    const draft = await generateDirector({ subject, facts });
    const r = await importDirector(id, draft.text, { dryRun: false });
    if (!r.ok) throw new StudioError("validation", `The writer's draft had problems: ${r.doc.errors.slice(0, 3).join("; ")}`);
    const latest = await readProject(id);
    await writeProject(applyCast(latest).project);
    return NextResponse.json({ scores: draft.rounds.at(-1)?.scores ?? null, summary: r.summary, provider: draft.provider, model: draft.model, scoreModel: draft.scoreModel, usage: draft.usageByJob, estimatedUsd: draft.estimatedUsd });
  } catch (error) {
    return errorResponse(error);
  }
}
