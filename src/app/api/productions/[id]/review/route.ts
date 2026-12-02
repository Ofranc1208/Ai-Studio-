import { NextResponse } from "next/server";
import { z } from "zod";
import { reviewProduction } from "@/lib/productions/review";
import { FINAL_CHECK_IDS } from "@/lib/productions/schema";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const Body = z.object({
  decision: z.enum(["approve", "reject"]),
  by: z.string().min(1).max(80),
  notes: z.string().max(4000).optional(),
  checks: z.record(z.enum(FINAL_CHECK_IDS), z.enum(["pass", "fail", "not_measured"])).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ production: await reviewProduction(id, Body.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error);
  }
}
