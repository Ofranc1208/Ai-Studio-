import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { projectIssues } from "@/lib/projects/shots";
import { readProject, updateProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const project = await readProject((await context.params).id);
    return NextResponse.json({ project, issues: projectIssues(project) });
  } catch (error) {
    return errorResponse(error, 404);
  }
}

/** Replace the plan (brief, script, masters, shots, edit). Renders and history are kept. */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const project = await updateProject((await context.params).id, await request.json());
    return NextResponse.json({ project, issues: projectIssues(project) });
  } catch (error) {
    return errorResponse(error);
  }
}
