import { NextResponse } from "next/server";
import { z } from "zod";
import { QUALITY_CHECK_IDS } from "@/lib/quality/schema";
import { clipPromotionChecks, promoteClip } from "@/lib/ugc/promote";
import { readUgcClip } from "@/lib/ugc/store";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const Body = z.object({
  by: z.string().min(1).max(80),
  notes: z.string().max(4000).optional(),
  checks: z.record(z.enum(QUALITY_CHECK_IDS), z.enum(["pass", "fail", "not_measured"])).optional(),
});

/** What promotion would require now (read-only). */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { checks } = await clipPromotionChecks(await readUgcClip(id));
    return NextResponse.json({ checks, promotable: checks.every((c) => c.ok) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ clip: await promoteClip(id, Body.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error);
  }
}
