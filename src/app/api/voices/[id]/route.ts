import { NextResponse } from "next/server";
import { readVoice, writeVoice, linkVoiceToActor } from "@/lib/voices/store";
import { VoiceCharacteristicsSchema } from "@/lib/voices/schema";
import { StudioError } from "@/lib/comfy/errors";
import { z } from "zod";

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
    const body = PatchBody.parse(await request.json());
    const voice = await readVoice(id);
    if (body.displayName) voice.displayName = body.displayName;
    if (body.characteristics) voice.characteristics = { ...voice.characteristics, ...body.characteristics };
    if (body.actorId !== undefined) {
      voice.actorId = body.actorId;
      if (body.actorId) await linkVoiceToActor(body.actorId, voice.id);
    }
    voice.updatedAt = new Date().toISOString();
    return NextResponse.json({ voice: await writeVoice(voice) });
  } catch (error) {
    const message = error instanceof StudioError || error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
