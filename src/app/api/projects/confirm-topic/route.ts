import { NextResponse } from "next/server";
import { z } from "zod";
import { brandName } from "@/lib/brands/brands";
import { listBrands } from "@/lib/brands/store";
import { errorResponse } from "@/lib/http/responses";
import { startProject } from "@/lib/projects/start";

export const dynamic = "force-dynamic";

const Body = z.object({
  idea: z.string().min(1),
  brandId: z.string().min(1),
  decisionId: z.string().min(8).max(80),
  displayName: z.string().max(120).optional(),
  originalTopic: z.string().max(12000).optional(),
  storyOrigin: z.enum(["model", "owner"]).optional(),
  ownerDirection: z.string().max(2000).optional(),
  lunaTopics: z.array(z.string()).max(3).optional(),
  solRecommendedId: z.string().nullable().optional(),
});

/** Creates one project for an owner topic confirmation. A repeated decision id returns that project. */
export async function POST(request: Request) {
  try {
    const body = Body.parse(await request.json());
    const brands = await listBrands([body.brandId]);
    const brand = brands.find((b) => b.id === body.brandId);
    if (!brand) return NextResponse.json({ error: "Pick a brand." }, { status: 400 });
    const { project } = await startProject(body.idea, brand.id, brandName(brands, brand.id), {
      displayName: body.displayName?.trim() || undefined,
      skipTitleLlm: true,
      originalTopic: body.originalTopic,
      storyOrigin: body.storyOrigin,
      ownerDirection: body.ownerDirection,
      decisionId: body.decisionId,
      lunaTopics: body.lunaTopics,
      solRecommendedId: body.solRecommendedId,
    });
    return NextResponse.json({ id: project.id, displayName: project.displayName }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
