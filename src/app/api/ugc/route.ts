import { NextResponse } from "next/server";
import { listUgcClips } from "@/lib/ugc/store";
import { CreateUgcClipInput } from "@/lib/ugc/schema";
import { generateTalkingClip } from "@/lib/ugc/generate";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";
export const maxDuration = 1200;

export async function GET() {
  return NextResponse.json({ clips: await listUgcClips() });
}

export async function POST(request: Request) {
  try {
    const body = CreateUgcClipInput.parse(await request.json());
    return NextResponse.json({ clip: await generateTalkingClip(body) });
  } catch (error) {
    return errorResponse(error);
  }
}
