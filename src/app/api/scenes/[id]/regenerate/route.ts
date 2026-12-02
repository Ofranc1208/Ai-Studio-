import { NextResponse } from "next/server";
import { z } from "zod";
import { requestSceneRegeneration } from "@/lib/scenes/register";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const Body = z.object({ by: z.string().min(1).max(80), notes: z.string().max(4000).optional() });

/** Record a regeneration request for this scene only. Starts no GPU job; upload the new still via /image. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ scene: await requestSceneRegeneration(id, Body.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error);
  }
}
