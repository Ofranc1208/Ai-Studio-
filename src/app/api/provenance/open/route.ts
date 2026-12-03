import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { openInComfy } from "@/lib/provenance/open-comfy";
import { parseLookup } from "@/lib/provenance/query";
import { describeGeneration } from "@/lib/provenance/resolve";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** "Open in ComfyUI": restore the reference files, save the graph as a workflow in ComfyUI's Workflows sidebar. */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const v = await describeGeneration(parseLookup(body));
    if (!v.found) return NextResponse.json({ error: v.reason }, { status: 404 });
    return NextResponse.json(await openInComfy(v));
  } catch (e) {
    return errorResponse(e);
  }
}