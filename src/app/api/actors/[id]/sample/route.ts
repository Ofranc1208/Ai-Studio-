import { NextResponse } from "next/server";
import { setActorSample } from "@/lib/actors/sample";
import { formFile } from "@/lib/http/form";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** multipart: file (MP4) + optional text, note. Becomes the actor's sample clip (a new version; old files stay). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const form = await request.formData();
    const { bytes } = await formFile(form, "file");
    const str = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : undefined);
    return NextResponse.json({ actor: await setActorSample(id, bytes, { text: str("text"), note: str("note") }) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
