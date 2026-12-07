import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { patchPlan, planView } from "@/lib/production/plan-edit";

export const dynamic = "force-dynamic";

/** The resolved production plan: scenes, wardrobe items, every shot resolved, and advisory continuity notes. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json(await planView(id));
  } catch (error) {
    return errorResponse(error);
  }
}

/** Edit story scenes and wardrobe items (shot-level contract fields are edited with the shot). */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    await patchPlan(id, await request.json());
    return NextResponse.json(await planView(id));
  } catch (error) {
    return errorResponse(error);
  }
}
