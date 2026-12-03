import { NextResponse } from "next/server";
import { z } from "zod";
import { readVoice } from "@/lib/voices/store";
import { setReferenceFromTake } from "@/lib/voices/design";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  file: z.string().min(1),
  design: z.object({ instruct: z.string().min(1).max(1000), seed: z.number().int().nonnegative().optional(), model: z.string().optional() }).optional(),
});

/** POST {file, design?}: make an existing take the designed voice's reference (new lines clone it). Sends the profile back to review. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    return NextResponse.json({ voice: await setReferenceFromTake(await readVoice(id), body.file, body.design) });
  } catch (error) {
    return errorResponse(error);
  }
}
