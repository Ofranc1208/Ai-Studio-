import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { readProject, writeProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

/** JSON: { displayName }. Renames a project (the id and folder stay the same). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { displayName } = (await request.json()) as { displayName?: string };
    const name = (displayName ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!name) return NextResponse.json({ error: "A project needs a name." }, { status: 400 });
    const current = await readProject((await context.params).id);
    const project = await writeProject({ ...current, displayName: name, history: [...current.history, { at: new Date().toISOString(), event: "renamed" }] });
    return NextResponse.json({ id: project.id, displayName: project.displayName });
  } catch (error) {
    return errorResponse(error, 404);
  }
}
