import { NextResponse } from "next/server";
import { readVoice, writeVoice } from "@/lib/voices/store";
import { reviewVoiceProfile } from "@/lib/voices/approval";
import { errorResponse } from "@/lib/http/responses";
import { DecisionBodySchema } from "@/lib/quality/approval";

export const dynamic = "force-dynamic";


/** Voice identity approval (pins engine + characteristics). The reviewer is named; there is no default. Individual lines are approved per take. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const voice = reviewVoiceProfile(await readVoice(id), DecisionBodySchema.parse(await request.json()));
    return NextResponse.json({ voice: await writeVoice(voice) });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
