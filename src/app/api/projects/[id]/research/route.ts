import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { developBrief, readBrief } from "@/lib/projects/research";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** The saved brief, including a draft that has not replaced an approved one. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    return NextResponse.json(await readBrief((await context.params).id));
  } catch (error) {
    return errorResponse(error);
  }
}

/** Runs the bounded research path. Live Tavily is used only when the server has a key. */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const brief = await developBrief((await context.params).id, { allowLive: true });
    return NextResponse.json({ brief });
  } catch (error) {
    return errorResponse(error);
  }
}
