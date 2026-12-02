import { NextResponse } from "next/server";
import { z } from "zod";
import { readVoice } from "@/lib/voices/store";
import { generateSpeech } from "@/lib/voices/generate";
import { StudioError } from "@/lib/comfy/errors";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const Body = z.object({
  text: z.string().min(1),
  speaker: z.string().optional(),
  language: z.string().optional(),
  instruct: z.string().optional(),
  seed: z.number().int().nonnegative().max(2 ** 31).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    const voice = await generateSpeech(await readVoice(id), body);
    return NextResponse.json({ voice });
  } catch (error) {
    const message = error instanceof StudioError || error instanceof Error ? error.message : String(error);
    const status = error instanceof StudioError && error.kind === "validation" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
