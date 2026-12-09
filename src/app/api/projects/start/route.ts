import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { brandName } from "@/lib/brands/brands";
import { listBrands } from "@/lib/brands/store";
import { startProject } from "@/lib/projects/start";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** JSON: { idea, brandId, displayName? }. Creates the project after owner confirmation; optional title skips a second Luna call. */
export async function POST(request: Request) {
  try {
    const { idea, brandId, displayName, explored } = (await request.json()) as {
      idea?: string;
      brandId?: string;
      displayName?: string;
      explored?: boolean;
    };
    const brands = await listBrands([brandId]);
    const brand = brands.find((b) => b.id === brandId);
    if (!brand) return NextResponse.json({ error: "Pick a brand." }, { status: 400 });
    const { project, titleSource } = await startProject(idea ?? "", brand.id, brandName(brands, brand.id), {
      displayName: displayName?.trim() || undefined,
      skipTitleLlm: explored === true && Boolean(displayName?.trim()),
    });
    return NextResponse.json({ id: project.id, displayName: project.displayName, titleSource }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
