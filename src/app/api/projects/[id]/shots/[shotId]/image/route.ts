import { NextResponse } from "next/server";
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";
import { errorResponse } from "@/lib/http/responses";
import { listLibraryImages, replaceShotImage, targetSize } from "@/lib/projects/replace-image";
import { findShot } from "@/lib/projects/shots";
import { readProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Target size for this shot and the library pictures that can be picked. */
export async function GET(_req: Request, context: { params: Promise<{ id: string; shotId: string }> }) {
  try {
    const { id, shotId } = await context.params;
    const p = await readProject(id);
    return NextResponse.json({ target: targetSize(p, findShot(p, shotId)), library: await listLibraryImages() });
  } catch (error) {
    return errorResponse(error);
  }
}

const Library = z.object({ library: z.enum(["scene", "actor"]), id: z.string().min(1) });

/**
 * Replace image: multipart `file` (PNG, JPG or WEBP) or JSON {library, id}.
 * Adds a NEW version (source = upload | library); older versions stay.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string; shotId: string }> }) {
  try {
    const { id, shotId } = await context.params;
    if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const file = (await request.formData()).get("file");
      if (!(file instanceof File)) throw new StudioError("validation", "Choose an image file.");
      const bytes = Buffer.from(await file.arrayBuffer());
      return NextResponse.json(await replaceShotImage(id, shotId, { kind: "upload", bytes, name: file.name || "upload" }));
    }
    const body = Library.parse(await request.json());
    return NextResponse.json(await replaceShotImage(id, shotId, { kind: "library", ...body }));
  } catch (error) {
    return errorResponse(error);
  }
}
