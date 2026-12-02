import { NextResponse } from "next/server";
import { z } from "zod";
import { SceneGenerationSchema } from "@/lib/scenes/schema";
import { replaceSceneImage } from "@/lib/scenes/register";
import { errorResponse } from "@/lib/http/responses";
import { formFile, formJson, formJsonFile } from "@/lib/http/form";

export const dynamic = "force-dynamic";

/** Regenerate one scene: multipart image + generation (JSON) [+ workflow, experimental=true]. Other scenes are untouched. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const form = await request.formData();
    const generation = SceneGenerationSchema.parse(formJson(form, "generation"));
    const experimental = z.enum(["true", "false"]).default("false").parse(form.get("experimental") ?? undefined) === "true";
    const image = await formFile(form, "image");
    const scene = await replaceSceneImage(id, { ...image, workflow: await formJsonFile(form, "workflow") }, generation, { experimental });
    return NextResponse.json({ scene });
  } catch (error) {
    return errorResponse(error);
  }
}
