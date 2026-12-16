import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { reviewClaim } from "@/lib/projects/claims";

export const dynamic = "force-dynamic";

const Body = z.object({ claimId: z.string().min(1), decision: z.enum(["approve", "reject"]), by: z.string().min(1).max(80), text: z.string().min(1).optional() });

/** The owner allows or refuses one claim for use in our videos. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const body = Body.parse(await request.json());
    const project = await reviewClaim((await context.params).id, body.claimId, { decision: body.decision, by: body.by, text: body.text });
    return NextResponse.json({ claims: project.brief.claims });
  } catch (error) {
    return errorResponse(error);
  }
}
