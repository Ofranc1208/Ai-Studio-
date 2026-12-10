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

/** Writes a Master Content Brief. Public pages are read only when the body says `external: true` and Tavily is configured. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const body = (await request.json().catch(() => ({}))) as { external?: unknown };
    const brief = await developBrief((await context.params).id, { external: body.external === true });
    return NextResponse.json({ brief });
  } catch (error) {
    return errorResponse(error);
  }
}
