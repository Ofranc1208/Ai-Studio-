import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { cancelStoryboard, startStoryboard, storyboardJob, storyboardPlan } from "@/lib/projects/storyboard";
import { readProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

/** Queue status (poll this) and what a "missing only" run would do. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ job: storyboardJob(id), plan: await storyboardPlan(await readProject(id)) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

const Body = z.object({ shotIds: z.array(z.string()).optional(), dryRun: z.boolean().default(false), cancel: z.boolean().default(false) });

/** Start a sequential keyframe run: missing shots, or the selected ones. Never touches approved images. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const b = Body.parse(await request.json().catch(() => ({})));
    if (b.cancel) return NextResponse.json({ job: cancelStoryboard(id) });
    if (b.dryRun) return NextResponse.json({ plan: await storyboardPlan(await readProject(id), b.shotIds) });
    return NextResponse.json({ job: await startStoryboard(id, b.shotIds) }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
