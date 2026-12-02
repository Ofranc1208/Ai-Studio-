import { NextResponse } from "next/server";
import { loadSceneContext, sceneChecks } from "@/lib/scenes/approval";
import { updateScene } from "@/lib/scenes/register";
import { readScene } from "@/lib/scenes/store";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

/** Scene plus its live gate state (usable downstream or why not). */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const scene = await readScene(id);
    return NextResponse.json({ scene, gate: sceneChecks(await loadSceneContext(scene)) });
  } catch (error) {
    return errorResponse(error, 404);
  }
}

/** Metadata only (name, description, project, dialogue); the image and its approval are untouched. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ scene: await updateScene(id, await request.json()) });
  } catch (error) {
    return errorResponse(error);
  }
}
