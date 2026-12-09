import { NextResponse } from "next/server";
import { brandName, brandTopicRulesText } from "@/lib/brands/brands";
import { listBrands, readBrandProfile } from "@/lib/brands/store";
import { errorResponse } from "@/lib/http/responses";
import { acceptSource } from "@/lib/projects/start";
import { evaluateTopics } from "@/lib/projects/start/evaluate";
import { appendCreativeTrace } from "@/lib/projects/start/trace";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** JSON: { idea, brandId, topics: [string, string, string] }. Does not rewrite topics or create a project. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { idea?: string; brandId?: string; topics?: string[] };
    const brands = await listBrands([body.brandId]);
    const brand = brands.find((b) => b.id === body.brandId);
    if (!brand) return NextResponse.json({ error: "Pick a brand." }, { status: 400 });
    const topics = body.topics;
    if (!topics || topics.length !== 3 || topics.some((t) => typeof t !== "string" || t.trim().length < 12)) {
      return NextResponse.json({ error: "Evaluation needs the three topics from Explore topics." }, { status: 400 });
    }
    const idea = acceptSource(body.idea ?? "");
    const profile = await readBrandProfile(brand.id).catch(() => null);
    const result = await evaluateTopics({
      idea,
      brandName: brandName(brands, brand.id),
      brandId: brand.id,
      brandIdentityText: profile ? brandTopicRulesText(profile) : "",
      topics: [topics[0]!, topics[1]!, topics[2]!],
    });
    let traceError: string | undefined;
    try {
      await appendCreativeTrace({
        kind: "evaluate",
        brandId: brand.id,
        source: idea,
        topics: result.topics.map((t) => t.topic),
        model: result.model ?? null,
        protocolSha256: result.protocolSha256 ?? null,
        recommendedId: result.recommendedId,
        sourceKind: result.source,
      });
    } catch (error) {
      traceError = error instanceof Error ? error.message : "The creative trace could not be written.";
    }
    return NextResponse.json(traceError ? { ...result, traceError } : result);
  } catch (error) {
    return errorResponse(error);
  }
}
