import { NextResponse } from "next/server";
import { z } from "zod";
import { readVoice, writeVoice } from "@/lib/voices/store";
import { StudioError } from "@/lib/comfy/errors";

export const dynamic = "force-dynamic";

const Body = z.object({
  status: z.enum(["approved", "rejected"]),
  by: z.string().default("owner"),
  notes: z.string().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    const voice = await readVoice(id);
    const now = new Date().toISOString();
    voice.approval = { status: body.status, by: body.by, at: now };
    voice.updatedAt = now;
    return NextResponse.json({ voice: await writeVoice(voice) });
  } catch (error) {
    const message = error instanceof StudioError || error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
