import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { patchShot } from "@/lib/projects/edit-shot";
import { projectIssues } from "@/lib/projects/shots";

export const dynamic = "force-dynamic";

/** Edit one shot's storyboard fields (prompts, camera, duration, motion, recipe). Other shots are untouched. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string; shotId: string }> }) {
  try {
    const { id, shotId } = await context.params;
    const project = await patchShot(id, shotId, await request.json());
    return NextResponse.json({ project, issues: projectIssues(project) });
  } catch (error) {
    return errorResponse(error);
  }
}
