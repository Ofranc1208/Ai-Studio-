import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { createProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

/** JSON: a project plan (see src/lib/projects/schema.ts ProjectInputSchema), typed or pasted from the Director prompt. */
export async function POST(request: Request) {
  try {
    return NextResponse.json({ project: await createProject(await request.json()) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
