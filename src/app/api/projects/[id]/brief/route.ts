import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { reviewBrief } from "@/lib/projects/research";

export const dynamic = "force-dynamic";

const Body = z.object({ decision: z.enum(["approve", "reject"]), by: z.string().min(1).max(80), notes: z.string().max(2000).optional() });

/** The owner accepts or rejects a completed brief. This does not verify claims. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const body = Body.parse(await request.json());
    const brief = await reviewBrief((await context.params).id, body);
    return NextResponse.json({ brief });
  } catch (error) {
    return errorResponse(error);
  }
}
