import { NextResponse } from "next/server";
import { CreateSceneFields } from "@/lib/scenes/schema";
import { createScene } from "@/lib/scenes/register";
import { listScenes } from "@/lib/scenes/store";
import { errorResponse } from "@/lib/http/responses";
import { formFile, formJson, formJsonFile } from "@/lib/http/form";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const projectId = new URL(request.url).searchParams.get("projectId") ?? undefined;
  return NextResponse.json({ scenes: await listScenes({ projectId }) });
}

/** multipart/form-data: meta (JSON: CreateSceneFields), image (PNG/JPEG), optional workflow (API JSON). */
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const meta = CreateSceneFields.parse(formJson(form, "meta"));
    const image = await formFile(form, "image");
    const scene = await createScene(meta, { ...image, workflow: await formJsonFile(form, "workflow") });
    return NextResponse.json({ scene }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
