import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { parseLookup, lookupQuery } from "@/lib/provenance/query";
import { describeGeneration } from "@/lib/provenance/resolve";

export const dynamic = "force-dynamic";

/** "How this was made" for one asset: recipe, models, prompt, seed, steps and each reference with its role. No graph body (see /graph). */
export async function GET(request: Request) {
  try {
    const lookup = parseLookup(new URL(request.url).searchParams);
    const v = await describeGeneration(lookup);
    if (!v.found) return NextResponse.json(v);
    const q = lookupQuery(lookup);
    const { graph, references, ...rest } = v;
    void graph;
    return NextResponse.json({
      ...rest,
      graphUrl: `/api/provenance/graph?${q}`,
      references: references.map((r) => ({ nodeId: r.nodeId, input: r.input, kind: r.kind, role: r.role, ref: r.ref, available: r.available, url: r.available ? `/api/provenance/ref?${q}&node=${encodeURIComponent(r.nodeId)}&input=${encodeURIComponent(r.input)}` : null })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}