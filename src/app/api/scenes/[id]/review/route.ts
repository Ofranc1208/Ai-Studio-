import { NextResponse } from "next/server";
import { z } from "zod";
import { loadSceneContext, reviewScene } from "@/lib/scenes/approval";
import { SCENE_CHECK_IDS } from "@/lib/scenes/schema";
import { readScene, writeScene } from "@/lib/scenes/store";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const Body = z.object({
  decision: z.enum(["approve", "reject"]),
  by: z.string().min(1).max(80),
  notes: z.string().max(4000).optional(),
  checks: z.record(z.enum(SCENE_CHECK_IDS), z.enum(["pass", "fail", "not_measured"])).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    const scene = reviewScene(await loadSceneContext(await readScene(id)), body);
    return NextResponse.json({ scene: await writeScene(scene) });
  } catch (error) {
    return errorResponse(error);
  }
}
