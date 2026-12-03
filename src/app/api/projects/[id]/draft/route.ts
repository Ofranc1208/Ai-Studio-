import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { cancelDraft, draftJob, startDraft } from "@/lib/projects/draft";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  return NextResponse.json({ job: draftJob((await context.params).id) });
}

/** {} starts "Draft my video"; { cancel: true } stops it. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { cancel } = z.object({ cancel: z.boolean().optional() }).parse(await request.json().catch(() => ({})));
    if (cancel) return NextResponse.json({ job: cancelDraft(id) });
    return NextResponse.json({ job: await startDraft(id) }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
