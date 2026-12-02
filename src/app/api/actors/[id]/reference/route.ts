import { NextResponse } from "next/server";
import { z } from "zod";
import { importMasterReference } from "@/lib/actors/reference";
import { errorResponse } from "@/lib/http/responses";
import { formFields, formFile } from "@/lib/http/form";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Fields = z.object({
  by: z.string().min(1).max(80),
  provider: z.string().min(1).max(120),
  modelId: z.string().max(120).optional(),
  license: z.string().min(1).max(200),
  licenseStatus: z.enum(["cleared", "restricted", "unknown"]).optional(),
  notes: z.string().max(4000).optional(),
});

/** Import a new master reference (multipart: image + fields). Versioned; resets approval. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const form = await request.formData();
    const { by, ...source } = Fields.parse(formFields(form));
    const actor = await importMasterReference(id, await formFile(form, "image"), { by, source });
    return NextResponse.json({ actor }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
