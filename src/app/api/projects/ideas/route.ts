import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { brandName, brandRulesText } from "@/lib/brands/brands";
import { listBrands, readBrandProfile } from "@/lib/brands/store";
import { suggestIdeas } from "@/lib/projects/start";
import { listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** JSON: { brandId }. Three topic ideas for that brand (cheap Luna call; empty with a note when the writer is off). */
export async function POST(request: Request) {
  try {
    const { brandId } = (await request.json()) as { brandId?: string };
    const projects = await listProjects().catch(() => []);
    const brands = await listBrands([brandId]);
    const titles = projects.filter((p) => p.brandId === brandId).map((p) => p.displayName);
    const profile = brandId ? await readBrandProfile(brandId).catch(() => null) : null;
    return NextResponse.json(await suggestIdeas(brandName(brands, brandId), titles, undefined, profile ? brandRulesText(profile) : "", brandId));
  } catch (error) {
    return errorResponse(error);
  }
}
