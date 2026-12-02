import { NextResponse } from "next/server";
import { readActor, updateCasting } from "@/lib/actors/store";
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

/** PATCH {casting: {...}}: update the casting notes (good for, tags, recommended voice). */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { casting?: unknown };
    const patch = CastingSchema.partial().parse(body.casting ?? {});
    return NextResponse.json({ actor: await updateCasting(id, patch) });
  } catch (error) {
    return errorResponse(error);
  }
}
