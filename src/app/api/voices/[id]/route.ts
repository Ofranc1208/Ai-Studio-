import { NextResponse } from "next/server";
import { z } from "zod";
import { readVoice, updateVoice } from "@/lib/voices/store";
import { VoiceCharacteristicsSchema } from "@/lib/voices/schema";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ voice: await readVoice(id) });
  } catch {
    return NextResponse.json({ error: "Voice not found" }, { status: 404 });
  }
}

const PatchBody = z.object({
  displayName: z.string().min(1).optional(),
  actorId: z.string().nullable().optional(),
  characteristics: VoiceCharacteristicsSchema.partial().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ voice: await updateVoice(id, PatchBody.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
