import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { attachToShot } from "@/lib/projects/attach";
import { AssetRefSchema } from "@/lib/projects/schema";

export const dynamic = "force-dynamic";

const Body = z.discriminatedUnion("field", [
  z.object({ field: z.literal("character"), id: z.string().min(1).nullable() }),
  z.object({ field: z.literal("voice"), id: z.string().min(1).nullable() }),
  z.object({ field: z.enum(["startImage", "audio", "take"]), ref: AssetRefSchema.partial().required({ kind: true }) }),
]);

/** Attach an actor, voice, start image, dialogue take or existing clip to a shot. */
export async function POST(request: Request, context: { params: Promise<{ id: string; shotId: string }> }) {
  try {
    const { id, shotId } = await context.params;
    return NextResponse.json({ project: await attachToShot(id, shotId, Body.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error);
  }
}
