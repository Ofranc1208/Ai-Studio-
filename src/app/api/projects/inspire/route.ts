import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { brandName, brandTopicRulesText } from "@/lib/brands/brands";
import { readApprovedResearch } from "@/lib/brands/business-knowledge";
import { installBrandTopicEditorialSeedIfMissing } from "@/lib/brands/topic-editorial";
import { listBrands, readBrandProfile } from "@/lib/brands/store";
import { inspireTopic } from "@/lib/projects/start/inspire";
import { appendCreativeTrace } from "@/lib/projects/start/trace";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** JSON: { brandId }. One creative direction; does not create a project or explore. */
export async function POST(request: Request) {
  try {
    const { brandId } = (await request.json()) as { brandId?: string };
    const brands = await listBrands([brandId]);
    const brand = brands.find((b) => b.id === brandId);
    if (!brand) return NextResponse.json({ error: "Pick a brand." }, { status: 400 });
    if (!brandId || !(await readApprovedResearch(brandId))) {
      return NextResponse.json({ error: "Approve business intelligence for this brand first." }, { status: 400 });
    }
    const profile = await readBrandProfile(brandId).catch(() => null);
    await installBrandTopicEditorialSeedIfMissing(brandId);
    const result = await inspireTopic(
      brandName(brands, brand.id),
      brand.id,
      profile ? brandTopicRulesText(profile) : "",
    );
    let traceError: string | undefined;
    try {
      await appendCreativeTrace({
        kind: "inspire",
        brandId: brand.id,
        direction: result.direction || null,
        model: result.model ?? null,
        sourceKind: result.source,
        reason: result.reason ?? null,
      });
    } catch (error) {
      traceError = error instanceof Error ? error.message : "The creative trace could not be written.";
    }
    return NextResponse.json(traceError ? { ...result, traceError } : result);
  } catch (error) {
    return errorResponse(error);
  }
}