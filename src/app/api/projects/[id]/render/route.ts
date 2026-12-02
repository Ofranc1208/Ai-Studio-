import { NextResponse } from "next/server";
import { z } from "zod";
import { renderProject } from "@/lib/editor/render";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";
export const maxDuration = 900;

const Body = z.object({ preview: z.boolean().default(false), dryRun: z.boolean().default(false) });

/** Render the edit with one ffmpeg pass. Refused on unapproved inputs unless preview. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json(await renderProject(id, Body.parse(await request.json().catch(() => ({})))));
  } catch (error) {
    return errorResponse(error);
  }
}
