import { NextResponse } from "next/server";
import { actorDir } from "@/lib/actors/store";
import { resolveUnder } from "@/lib/storage/paths";
import { fileResponse, contentTypeFor } from "@/lib/http/responses";
import { parseWidthParam } from "@/lib/media/width";
import { thumbnailJpeg } from "@/lib/media/thumbnail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = /^[a-zA-Z0-9._-]+$/;

export async function GET(request: Request, context: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await context.params;
  if (!ALLOWED.test(file)) return NextResponse.json({ error: "Invalid file name." }, { status: 400 });
  try {
    const fullPath = resolveUnder(actorDir(id), file);
    const width = parseWidthParam(request);
    if (width && contentTypeFor(file).startsWith("image/")) {
      try {
        const jpeg = await thumbnailJpeg(fullPath, width);
        return new Response(new Uint8Array(jpeg), {
          headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=60, must-revalidate" },
        });
      } catch {
        // Fall back to the original if ffmpeg is missing or the file is not an image.
      }
    }
    return await fileResponse(request, fullPath, file);
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
