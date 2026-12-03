import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { readProject, writeProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

/** JSON: { archived: boolean }. Hides (or restores) a project on the home screen. Nothing is deleted. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { archived } = (await request.json()) as { archived?: boolean };
    if (typeof archived !== "boolean") return NextResponse.json({ error: "Send { archived: true | false }." }, { status: 400 });
    const current = await readProject((await context.params).id);
    const project = await writeProject({ ...current, archived });
    return NextResponse.json({ project: { id: project.id, archived: project.archived } });
  } catch (error) {
    return errorResponse(error, 404);
  }
}
