import { NextResponse } from "next/server";
import { readUgcClip } from "@/lib/ugc/store";
import { clipApprovalCheck, currentClipPins } from "@/lib/ugc/gate";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

/** Clip plus its effective production gate (approved and unchanged, or why not). */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const clip = await readUgcClip(id);
    const gate = await currentClipPins(clip)
      .then((pins) => clipApprovalCheck(clip, pins))
      .catch((e: unknown) => ({ label: `clip ${clip.id}`, ok: false, reason: e instanceof Error ? e.message : String(e) }));
    return NextResponse.json({ clip, gate });
  } catch (error) {
    return errorResponse(error, 404);
  }
}
