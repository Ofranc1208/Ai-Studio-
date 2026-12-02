import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { createProject, listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ projects: await listProjects() });
}

/** JSON: a project plan (see src/lib/projects/schema.ts ProjectInputSchema), typed or pasted from the Director prompt. */
export async function POST(request: Request) {
  try {
    return NextResponse.json({ project: await createProject(await request.json()) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
