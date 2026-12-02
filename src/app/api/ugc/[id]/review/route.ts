import { NextResponse } from "next/server";
import { z } from "zod";
import { QUALITY_CHECK_IDS } from "@/lib/quality/schema";
import { reviewClip } from "@/lib/ugc/review";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const CheckValue = z.enum(["pass", "fail", "not_measured"]);
const Body = z.object({
  decision: z.enum(["approve", "reject"]),
  by: z.string().min(1).max(80),
  notes: z.string().max(4000).optional(),
  checks: z.record(z.enum(QUALITY_CHECK_IDS), CheckValue).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    return NextResponse.json({ clip: await reviewClip(id, body) });
  } catch (error) {
    return errorResponse(error);
  }
}
