import { NextResponse } from "next/server";
import { setActorReferenceVideo } from "@/lib/actors/sample";
import { formFile } from "@/lib/http/form";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** multipart: file (MP4) + optional note. Stored as the actor's reference video (a new version; old files stay). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const form = await request.formData();
    const { bytes } = await formFile(form, "file");
    const note = typeof form.get("note") === "string" ? (form.get("note") as string) : undefined;
    return NextResponse.json({ actor: await setActorReferenceVideo(id, bytes, { note }) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
