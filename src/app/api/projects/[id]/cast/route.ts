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

const Body = z.object({ cast: z.array(z.object({ actorId: z.string().min(1), voiceId: z.string().nullable().optional(), role: z.string().max(80).optional() })).max(12) });

/** Choose the project's cast (first actor leads). Fills actor and voice on shots that have none. */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { cast } = Body.parse(await request.json());
    return NextResponse.json(await setCast((await context.params).id, cast));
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
