import { NextResponse } from "next/server";
import { z } from "zod";
import { reviewSample } from "@/lib/actors/sample";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ decision: z.enum(["approve", "reject"]), by: z.string().min(1), notes: z.string().optional() });

/** Approve or reject the actor's current sample clip (pins the clip hash). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ actor: await reviewSample(id, Body.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error, 400);
  }
}