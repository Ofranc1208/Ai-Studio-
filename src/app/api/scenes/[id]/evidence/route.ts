import { NextResponse } from "next/server";
import { attachSceneEvidence } from "@/lib/scenes/register";
import { errorResponse } from "@/lib/http/responses";
import { formFile } from "@/lib/http/form";

export const dynamic = "force-dynamic";

/** multipart file: a full-resolution master-vs-still comparison for the current scene version. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const file = await formFile(await request.formData(), "file");
    return NextResponse.json({ scene: await attachSceneEvidence(id, file) });
  } catch (error) {
    return errorResponse(error);
  }
}
