import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { brandName, brandTopicRulesText } from "@/lib/brands/brands";
import { readApprovedResearch } from "@/lib/brands/business-knowledge";
import { installBrandTopicEditorialSeedIfMissing } from "@/lib/brands/topic-editorial";
import { listBrands, readBrandProfile } from "@/lib/brands/store";
import { directorLlm } from "@/lib/director/llm";
import { exploreTopic } from "@/lib/projects/start";
import { appendCreativeTrace, promptTrace } from "@/lib/projects/start/trace";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** JSON: { idea, brandId }. Evaluates the owner's topic; does not create a project. */
export async function POST(request: Request) {
  try {
    const { idea, brandId } = (await request.json()) as { idea?: string; brandId?: string };
    const brands = await listBrands([brandId]);
    const brand = brands.find((b) => b.id === brandId);
    if (!brand) return NextResponse.json({ error: "Pick a brand." }, { status: 400 });
    if (!brandId || !(await readApprovedResearch(brandId))) {
      return NextResponse.json({ error: "Approve business intelligence for this brand first." }, { status: 400 });
    }
    const profile = brandId ? await readBrandProfile(brandId).catch(() => null) : null;
    if (brandId) await installBrandTopicEditorialSeedIfMissing(brandId);
    const full = await exploreTopic(
      idea ?? "",
      brandName(brands, brand.id),
      brand.id,
      profile ? brandTopicRulesText(profile) : "",
    );
    const { prompt, ...result } = full;
    let traceError: string | undefined;
    try {
      await appendCreativeTrace({
        kind: "explore",
        brandId: brand.id,
        source: idea ?? "",
        topics: result.topics,
        sourceKind: result.source,
        ...(prompt ? promptTrace("topics", prompt.system, prompt.user, directorLlm("topics")?.model ?? result.model ?? null) : { model: result.model ?? null }),
      });
    } catch (error) {
      traceError = error instanceof Error ? error.message : "The creative trace could not be written.";
    }
    return NextResponse.json(traceError ? { ...result, traceError } : result);
  } catch (error) {
    return errorResponse(error);
  }
}