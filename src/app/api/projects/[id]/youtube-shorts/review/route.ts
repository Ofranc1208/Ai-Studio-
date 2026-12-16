import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { reviewShortsBrief } from "@/lib/platforms/youtube-shorts";

export const dynamic = "force-dynamic";

const Body = z.object({
  decision: z.enum(["approve", "reject"]),
  by: z.string().min(1).max(80),
  revision: z.string().min(1),
  notes: z.string().max(2000).optional(),
});

/** The owner accepts or rejects the YouTube Shorts brief. The studio does not approve it. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const body = Body.parse(await request.json());
    const brief = await reviewShortsBrief((await context.params).id, body);
    return NextResponse.json({ brief });
  } catch (error) {
    return errorResponse(error);
  }
}
