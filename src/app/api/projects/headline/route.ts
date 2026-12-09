import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { brandName, brandRulesText } from "@/lib/brands/brands";
import { listBrands, readBrandProfile } from "@/lib/brands/store";
import { suggestYoutubeHeadline } from "@/lib/projects/start";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** JSON: { topic, source, brandId }. One YouTube Shorts headline. Does not create a project. */
export async function POST(request: Request) {
  try {
    const { topic, source, brandId } = (await request.json()) as { topic?: string; source?: string; brandId?: string };
    const brands = await listBrands([brandId]);
    const brand = brands.find((b) => b.id === brandId);
    if (!brand) return NextResponse.json({ error: "Pick a brand." }, { status: 400 });
    const profile = brandId ? await readBrandProfile(brandId).catch(() => null) : null;
    const result = await suggestYoutubeHeadline(
      topic ?? "",
      source ?? topic ?? "",
      brandName(brands, brand.id),
      brand.id,
      profile ? brandRulesText(profile) : "",
    );
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
