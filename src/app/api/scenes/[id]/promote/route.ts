import { NextResponse } from "next/server";
import { z } from "zod";
import { loadSceneContext } from "@/lib/scenes/approval";
import { promoteScene, scenePromotionChecks } from "@/lib/scenes/promote";
import { SCENE_CHECK_IDS } from "@/lib/scenes/schema";
import { readScene } from "@/lib/scenes/store";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const Body = z.object({
  by: z.string().min(1).max(80),
  notes: z.string().max(4000).optional(),
  checks: z.record(z.enum(SCENE_CHECK_IDS), z.enum(["pass", "fail", "not_measured"])).optional(),
});

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const checks = await scenePromotionChecks(await loadSceneContext(await readScene(id)));
    return NextResponse.json({ checks, promotable: checks.every((c) => c.ok) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ scene: await promoteScene(id, Body.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error);
  }
}
