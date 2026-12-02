import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { chooseCandidate } from "@/lib/projects/edit-shot";

export const dynamic = "force-dynamic";

const Body = z.object({ takeId: z.string().min(1), by: z.string().min(1) });

/** "Use this one": make a keyframe candidate the shot's start image (older scene versions are restored as a new version; approval resets). */
export async function POST(request: Request, context: { params: Promise<{ id: string; shotId: string }> }) {
  try {
    const { id, shotId } = await context.params;
    const body = Body.parse(await request.json());
    return NextResponse.json({ project: await chooseCandidate(id, shotId, body.takeId, body.by) });
  } catch (error) {
    return errorResponse(error);
  }
}
