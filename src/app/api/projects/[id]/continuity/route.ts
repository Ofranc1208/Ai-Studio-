import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { patchContinuity } from "@/lib/projects/continuity-store";

export const dynamic = "force-dynamic";

/** Edit the project's continuity defaults: actor lock on/off, wardrobe, props. Shots keep their own overrides. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ project: await patchContinuity(id, await request.json()) });
  } catch (error) {
    return errorResponse(error);
  }
}
