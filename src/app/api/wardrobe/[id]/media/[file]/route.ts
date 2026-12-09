import { NextResponse } from "next/server";
import { fileResponse, contentTypeFor } from "@/lib/http/responses";
import { parseWidthParam } from "@/lib/media/width";
import { thumbnailJpeg } from "@/lib/media/thumbnail";
import { outfitFile, readOutfit } from "@/lib/wardrobe/store";

export const dynamic = "force-dynamic";

const ALLOWED = /^[A-Za-z0-9._-]+\.png$/;

export async function GET(request: Request, context: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await context.params;
  if (!ALLOWED.test(file)) return NextResponse.json({ error: "Invalid file name." }, { status: 400 });
  const outfit = await readOutfit(id);
  if (!outfit || outfit.file !== file) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const fullPath = outfitFile(outfit);
  if (!fullPath) return NextResponse.json({ error: "Not found." }, { status: 404 });
  try {
    const width = parseWidthParam(request);
    if (width && contentTypeFor(file).startsWith("image/")) {
      try {
        const jpeg = await thumbnailJpeg(fullPath, width);
        return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=60, must-revalidate" } });
      } catch { /* original */ }
    }
    return await fileResponse(request, fullPath, file);
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
