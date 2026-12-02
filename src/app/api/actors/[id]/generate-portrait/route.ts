import { NextResponse } from "next/server";
import { generateActorPortrait } from "@/lib/actors/generate-portrait";
import { StudioError } from "@/lib/comfy/errors";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const Body = z.object({
  prompt: z.string().optional(),
  seed: z.number().int().nonnegative().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const json = await request.json().catch(() => ({}));
    const body = Body.parse(json);
    const result = await generateActorPortrait({ actorId: id, prompt: body.prompt, seed: body.seed });
    return NextResponse.json(result);
  } catch (error) {
    const status = error instanceof StudioError && error.kind === "license" ? 403 : 400;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status },
    );
  }
}
