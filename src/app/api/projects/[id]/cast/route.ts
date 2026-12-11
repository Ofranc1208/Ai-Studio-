import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { castOf, setCast } from "@/lib/projects/cast";
import { readProject } from "@/lib/projects/store";
import { suggestCast } from "@/lib/projects/suggest";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    return NextResponse.json({ cast: castOf(await readProject((await context.params).id)) });
  } catch (error) {
    return errorResponse(error);
  }
}

const Body = z.object({
  cast: z.array(z.object({
    actorId: z.string().min(1),
    voiceId: z.string().nullable().optional(),
    role: z.string().max(80).optional(),
    character: z.object({ name: z.string().max(80).optional(), description: z.string().max(600).optional() }).optional(),
  })).max(12),
  by: z.string().max(80).optional(),
  /** Only to give a character a different voice than its locked one. */
  voiceChange: z.object({ by: z.string().trim().min(1), reason: z.string().trim().min(1).max(400) }).optional(),
});

/** Choose the project's cast (first actor leads), lock each character's voice, fill actor and voice on shots that have none. */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { cast, by, voiceChange } = Body.parse(await request.json());
    return NextResponse.json(await setCast((await context.params).id, cast, { by, voiceChange }));
  } catch (error) {
    return errorResponse(error);
  }
}

/** { action: "suggest" }: Luna's top 3 actors for this project, with reasons. Saves nothing. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    z.object({ action: z.literal("suggest") }).parse(await request.json());
    return NextResponse.json(await suggestCast(await readProject((await context.params).id)));
  } catch (error) {
    return errorResponse(error);
  }
}
