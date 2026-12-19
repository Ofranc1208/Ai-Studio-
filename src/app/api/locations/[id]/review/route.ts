import { NextResponse } from "next/server";
import { z } from "zod";
import { reviewLocationPlate } from "@/lib/library/asset-review";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  decision: z.enum(["approved", "rejected"]),
  by: z.string().min(1).default("Owner"),
  notes: z.string().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    return NextResponse.json({ location: await reviewLocationPlate(id, body) });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
