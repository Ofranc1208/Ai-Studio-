import { NextResponse } from "next/server";
import { reviewSample } from "@/lib/actors/sample";
import { errorResponse } from "@/lib/http/responses";
import { DecisionBodySchema } from "@/lib/quality/approval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";


/** Approve or reject the actor's current sample clip (pins the clip hash). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ actor: await reviewSample(id, DecisionBodySchema.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error, 400);
  }
}