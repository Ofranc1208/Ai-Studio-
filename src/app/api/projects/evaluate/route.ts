import { NextResponse } from "next/server";
import { brandName, brandTopicRulesText } from "@/lib/brands/brands";
import { readApprovedResearch } from "@/lib/brands/business-knowledge";
import { listBrands, readBrandProfile } from "@/lib/brands/store";
import { directorLlm } from "@/lib/director/llm";
import { errorResponse } from "@/lib/http/responses";
import { evaluateTopics } from "@/lib/projects/start/evaluate";
import { appendCreativeTrace, promptTrace } from "@/lib/projects/start/trace";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** JSON: { idea, brandId, topics: [string, string, string] }. Does not rewrite topics or create a project. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { idea?: string; brandId?: string; topics?: string[] };
    const brands = await listBrands([body.brandId]);
    const brand = brands.find((b) => b.id === body.brandId);
    if (!brand) return NextResponse.json({ error: "Pick a brand." }, { status: 400 });
    if (!(await readApprovedResearch(brand.id))) {
      return NextResponse.json({ error: "Approve business intelligence for this brand first." }, { status: 400 });
    }
    const topics = body.topics;
    if (!topics || topics.length !== 3 || topics.some((t) => typeof t !== "string" || t.trim().length < 12)) {
      return NextResponse.json({ error: "Evaluation needs the three topics from Explore topics." }, { status: 400 });
    }
    const idea = body.idea ?? "";
    const profile = await readBrandProfile(brand.id).catch(() => null);
    const full = await evaluateTopics({
      idea,
      brandName: brandName(brands, brand.id),
      brandId: brand.id,
      brandIdentityText: profile ? brandTopicRulesText(profile) : "",
      topics: [topics[0]!, topics[1]!, topics[2]!],
    });
    const { prompt, ...result } = full;
    let traceError: string | undefined;
    try {
      await appendCreativeTrace({
        kind: "evaluate",
        brandId: brand.id,
        source: idea,
        topics: result.topics.map((t) => t.topic),
        protocolSha256: result.protocolSha256 ?? null,
        recommendedId: result.recommendedId,
        sourceKind: result.source,
        sheet: result.topics.map((t) => ({ id: t.id, topic: t.topic, scores: t.scores, notes: t.notes, eligible: t.eligible, overall: t.overall, credibilityNote: t.credibilityNote })),
        ...(prompt ? promptTrace("topicEval", prompt.system, prompt.user, directorLlm("topicEval")?.model ?? result.model ?? null) : { model: result.model ?? null }),
      });
    } catch (error) {
      traceError = error instanceof Error ? error.message : "The creative trace could not be written.";
    }
    return NextResponse.json(traceError ? { ...result, traceError } : result);
  } catch (error) {
    return errorResponse(error);
  }
}
