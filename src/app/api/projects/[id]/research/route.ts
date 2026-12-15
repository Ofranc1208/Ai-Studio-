import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { developBrief, readBriefWorkspace } from "@/lib/projects/research";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** The saved brief, including a draft that has not replaced an approved one. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    return NextResponse.json(await readBriefWorkspace((await context.params).id));
  } catch (error) {
    return errorResponse(error);
  }
}

/** Writes a Master Content Brief. The owner action always reads public pages. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const body = (await request.json().catch(() => ({}))) as { credibilityNote?: unknown; revisionNote?: unknown };
    const credibilityNote = typeof body.credibilityNote === "string" ? body.credibilityNote.slice(0, 600) : undefined;
    const revisionNote = typeof body.revisionNote === "string" ? body.revisionNote.slice(0, 600) : undefined;
    const brief = await developBrief((await context.params).id, { external: true, credibilityNote, revisionNote });
    return NextResponse.json({ brief });
  } catch (error) {
    return errorResponse(error);
  }
}
