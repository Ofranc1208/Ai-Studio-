import { NextResponse } from "next/server";
import { CreateUgcClipInput } from "@/lib/ugc/schema";
import { dryRunTalkingClip } from "@/lib/ugc/plan";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

/** Dry run: same body as POST /api/ugc. Runs the approval gate and returns the graph that would be queued. No GPU, no uploads, nothing written. */
export async function POST(request: Request) {
  try {
    return NextResponse.json({ plan: await dryRunTalkingClip(CreateUgcClipInput.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error);
  }
}
