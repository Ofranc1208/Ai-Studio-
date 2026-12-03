import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { addMissingShots, saveStory } from "@/lib/projects/story";
import { writeStory } from "@/lib/projects/write-story";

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
    const { draft, summary } = await writeStory(id);
    return NextResponse.json({ scores: draft.rounds.at(-1)?.scores ?? null, summary, provider: draft.provider, model: draft.model, scoreModel: draft.scoreModel, usage: draft.usageByJob, estimatedUsd: draft.estimatedUsd });
  } catch (error) {
    return errorResponse(error);
  }
}
