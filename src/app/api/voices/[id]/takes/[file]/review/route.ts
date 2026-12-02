import { NextResponse } from "next/server";
import { z } from "zod";
import { readVoice, writeVoice } from "@/lib/voices/store";
import { reviewTake } from "@/lib/voices/approval";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const Body = z.object({
  decision: z.enum(["approve", "reject"]),
  by: z.string().min(1).max(80),
  notes: z.string().max(4000).optional(),
});

/** Dialogue-audio approval for one take (owner listened at normal speed). */
export async function POST(request: Request, context: { params: Promise<{ id: string; file: string }> }) {
  try {
    const { id, file } = await context.params;
    const body = Body.parse(await request.json());
    const voice = await reviewTake(await readVoice(id), decodeURIComponent(file), body);
    return NextResponse.json({ voice: await writeVoice(voice) });
  } catch (error) {
    return errorResponse(error);
  }
}
