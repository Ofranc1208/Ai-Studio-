import { NextResponse } from "next/server";
import { z } from "zod";
import { readVoice } from "@/lib/voices/store";
import { importTake } from "@/lib/voices/import";
import { errorResponse } from "@/lib/http/responses";
import { formFields, formFile } from "@/lib/http/form";

export const dynamic = "force-dynamic";

const Fields = z.object({
  text: z.string().min(1).max(4000),
  provider: z.string().min(1).max(120),
  model: z.string().max(200).optional(),
  voice: z.string().max(120).optional(),
  license: z.string().min(1).max(400),
  usageRights: z.string().max(2000).optional(),
});

/** multipart/form-data: file (WAV) + Fields. Imports an approved-elsewhere or externally rendered take as pending_review. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const form = await request.formData();
    const { bytes, name } = await formFile(form, "file");
    const f = Fields.parse(formFields(form));
    const voice = await importTake(await readVoice(id), {
      bytes,
      text: f.text,
      source: { provider: f.provider, model: f.model, voice: f.voice, license: f.license, usageRights: f.usageRights, originalName: name },
    });
    return NextResponse.json({ voice }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
