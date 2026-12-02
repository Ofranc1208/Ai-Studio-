import { NextResponse } from "next/server";
import { z } from "zod";
import { registerRender } from "@/lib/productions/review";
import { errorResponse } from "@/lib/http/responses";
import { formFile, formJson } from "@/lib/http/form";

export const dynamic = "force-dynamic";

/** multipart: file (assembled MP4) + encode (JSON of the edit/encode settings). Refused unless every segment is approved. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const form = await request.formData();
    const encode = z.record(z.unknown()).default({}).parse(formJson(form, "encode"));
    const { bytes } = await formFile(form, "file");
    return NextResponse.json({ production: await registerRender(id, bytes, encode) });
  } catch (error) {
    return errorResponse(error);
  }
}
