import { NextResponse } from "next/server";
import { readActor, updateActorText, updateCasting } from "@/lib/actors/store";
import { z } from "zod";
import { CastingSchema } from "@/lib/actors/schema";
import { errorResponse } from "@/lib/http/responses";
import { StudioError } from "@/lib/comfy/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const actor = await readActor(id);
    return NextResponse.json({ actor });
  } catch (error) {
    const status = error instanceof StudioError ? 400 : 404;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status },
    );
  }
}

const Text = z.object({ displayName: z.string().min(1).max(80).optional(), appearance: z.string().max(2000).optional(), personality: z.string().max(2000).optional() });

/** PATCH {casting?, displayName?, appearance?, personality?}: casting notes and text details (images and approvals are untouched). */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { casting?: unknown };
    const text = Text.parse(body);
    if (Object.keys(text).length) await updateActorText(id, text);
    if (body.casting === undefined) return NextResponse.json({ actor: await readActor(id) });
    const patch = CastingSchema.partial().parse(body.casting ?? {});
    return NextResponse.json({ actor: await updateCasting(id, patch) });
  } catch (error) {
    return errorResponse(error);
  }
}
