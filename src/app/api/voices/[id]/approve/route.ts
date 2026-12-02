import { NextResponse } from "next/server";
import { z } from "zod";
import { readVoice, writeVoice } from "@/lib/voices/store";
import { reviewVoiceProfile } from "@/lib/voices/approval";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const Body = z.object({
  status: z.enum(["approved", "rejected"]),
  by: z.string().min(1).default("owner"),
  notes: z.string().optional(),
});

/** Voice identity approval (pins engine + characteristics). Individual lines are approved per take. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    const voice = reviewVoiceProfile(await readVoice(id), { decision: body.status === "approved" ? "approve" : "reject", by: body.by, notes: body.notes });
    return NextResponse.json({ voice: await writeVoice(voice) });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
