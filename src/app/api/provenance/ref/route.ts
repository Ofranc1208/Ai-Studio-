import { NextResponse } from "next/server";
import { contentTypeFor, errorResponse, fileResponse } from "@/lib/http/responses";
import { parseWidthParam } from "@/lib/media/width";
import { thumbnailJpeg } from "@/lib/media/thumbnail";
import { parseLookup } from "@/lib/provenance/query";
import { describeGeneration, refFile } from "@/lib/provenance/resolve";
import { readRecord } from "@/lib/provenance/store";
import path from "node:path";

export const dynamic = "force-dynamic";

/** One reference file of a generation (?node=&input=), as a thumbnail with ?w=. Only files the graph itself names are served. */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const lookup = parseLookup(url.searchParams);
    const v = await describeGeneration(lookup);
    if (!v.found) return NextResponse.json({ error: v.reason }, { status: 404 });
    const r = v.references.find((x) => x.nodeId === url.searchParams.get("node") && x.input === url.searchParams.get("input"));
    if (!r) return NextResponse.json({ error: "No such reference." }, { status: 404 });
    const rec = v.promptId ? await readRecord(v.promptId) : null;
    const stored = rec?.inputs.find((i) => i.nodeId === r.nodeId && i.input === r.input)?.stored ?? null;
    const full = await refFile(r.ref, stored);
    if (!full) return NextResponse.json({ error: "The reference file is no longer on disk." }, { status: 404 });
    const name = path.basename(full);
    const width = parseWidthParam(request);
    if (width && contentTypeFor(name).startsWith("image/")) {
      try {
        const jpeg = await thumbnailJpeg(full, width);
        return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=60, must-revalidate" } });
      } catch {
        // fall back to the original
      }
    }
    return await fileResponse(request, full, name);
  } catch (e) {
    return errorResponse(e);
  }
}