import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { cancelClips, clipJob, clipPlan, startClips } from "@/lib/projects/clip-queue";
import { readProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

/** Production queue status (poll this) and what an approved-only run would do. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const p = await readProject(id);
    return NextResponse.json({ job: clipJob(id), plan: await clipPlan(p), experimentalPlan: await clipPlan(p, { experimental: true }) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

const Body = z.object({ shotIds: z.array(z.string()).optional(), experimental: z.boolean().default(false), dryRun: z.boolean().default(false), cancel: z.boolean().default(false) });

/** Start a sequential clip run (talking clips + B-roll motion). Approved inputs only unless experimental. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const b = Body.parse(await request.json().catch(() => ({})));
    if (b.cancel) return NextResponse.json({ job: cancelClips(id) });
    if (b.dryRun) return NextResponse.json({ plan: await clipPlan(await readProject(id), { selected: b.shotIds, experimental: b.experimental }) });
    return NextResponse.json({ job: await startClips(id, { selected: b.shotIds, experimental: b.experimental }) }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
