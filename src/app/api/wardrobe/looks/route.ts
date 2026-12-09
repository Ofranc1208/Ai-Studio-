import { NextResponse } from "next/server";
import { z } from "zod";
import { generateActorLook } from "@/lib/library/continue";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";
export const maxDuration = 800;

const Body = z.object({ actorId: z.string().min(1), outfitId: z.string().min(1) });

/** Generate one actor in one outfit, or reuse the current look when both hashes still match. */
export async function POST(request: Request) {
  try {
    const body = Body.parse(await request.json());
    const result = await generateActorLook(body.actorId, body.outfitId);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
