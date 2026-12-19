import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { CreativeSchema } from "@/lib/platforms/youtube-shorts/head-of-story/contract";
import { editShortsBrief, generateShortsBrief, readShortsWorkspace } from "@/lib/platforms/youtube-shorts";

export const dynamic = "force-dynamic";

const EditBody = z.object({
  revision: z.string().min(1),
  creative: CreativeSchema,
  selectedHeadline: z.string().min(2).max(100),
});

/** Read the saved brief and the cost estimate. This does not call a model. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const workspace = await readShortsWorkspace((await context.params).id);
    return NextResponse.json(workspace);
  } catch (error) {
    return errorResponse(error);
  }
}

/** The owner asks for one YouTube Shorts Content Brief. Opening the tab does not call this. */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const brief = await generateShortsBrief((await context.params).id);
    return NextResponse.json({ brief });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Save the owner's edits. This does not call a model. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const body = EditBody.parse(await request.json());
    const brief = await editShortsBrief((await context.params).id, body);
    return NextResponse.json({ brief });
  } catch (error) {
    return errorResponse(error);
  }
}
