import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { reviewShot, selectShotTake } from "@/lib/projects/review";

export const dynamic = "force-dynamic";

const Body = z.union([
  z.object({ selectTakeId: z.string().min(1) }),
  z.object({ decision: z.enum(["approve", "reject"]), by: z.string().min(1), notes: z.string().optional(), target: z.enum(["image", "media"]).optional() }),
]);

/** Select a take for the edit, or approve/reject the shot's project-file take. */
export async function POST(request: Request, context: { params: Promise<{ id: string; shotId: string }> }) {
  try {
    const { id, shotId } = await context.params;
    const body = Body.parse(await request.json());
    const project = "selectTakeId" in body ? await selectShotTake(id, shotId, body.selectTakeId) : await reviewShot(id, shotId, body);
    return NextResponse.json({ project });
  } catch (error) {
    return errorResponse(error);
  }
}
