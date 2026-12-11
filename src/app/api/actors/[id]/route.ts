import { NextResponse } from "next/server";
import { readActor, updateCasting, updateIdentity } from "@/lib/actors/store";
import { z } from "zod";
import { CastingSchema, IdentitySchema } from "@/lib/actors/schema";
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

const Body = z.object({ displayName: z.string().min(1).max(80).optional(), identity: IdentitySchema.partial().optional(), casting: CastingSchema.partial().optional() });

/** PATCH {displayName?, identity?, casting?}: what the pictures show and the casting options (images and approvals are untouched). */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    if (body.displayName !== undefined || body.identity) await updateIdentity(id, { displayName: body.displayName, identity: body.identity });
    if (body.casting) await updateCasting(id, body.casting);
    return NextResponse.json({ actor: await readActor(id) });
  } catch (error) {
    return errorResponse(error);
  }
}
