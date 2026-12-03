import { NextResponse } from "next/server";
import { z } from "zod";
import { readVoice } from "@/lib/voices/store";
import { designReference } from "@/lib/voices/design";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  text: z.string().min(1).max(1000),
  /** Voice description: age, gender, timbre, pace, energy, accent. */
  instruct: z.string().min(1).max(1000),
  seed: z.number().int().nonnegative().max(2 ** 31).optional(),
  language: z.string().min(1).optional(),
});

/** POST: design a voice from a description (Qwen3-TTS 1.7B VoiceDesign) and make it the profile's reference take (pending review). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    return NextResponse.json({ voice: await designReference(await readVoice(id), body) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
