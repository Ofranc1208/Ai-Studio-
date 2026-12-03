import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { parseLookup } from "@/lib/provenance/query";
import { describeGeneration } from "@/lib/provenance/resolve";

export const dynamic = "force-dynamic";

/** The exact API-format graph (what ComfyUI's /prompt received). Drop it on the ComfyUI canvas, or use it with the API. */
export async function GET(request: Request) {
  try {
    const v = await describeGeneration(parseLookup(new URL(request.url).searchParams));
    if (!v.found) return NextResponse.json({ error: v.reason }, { status: 404 });
    return new Response(JSON.stringify(v.graph, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${v.key.slice(0, 12)}.workflow.api.json"` } });
  } catch (e) {
    return errorResponse(e);
  }
}