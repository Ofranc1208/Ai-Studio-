import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { generateShot } from "@/lib/projects/generate";

export const dynamic = "force-dynamic";
export const maxDuration = 1200;

const Body = z.object({
  step: z.enum(["keyframe", "clip"]),
  dryRun: z.boolean().default(false),
  experimental: z.boolean().default(false),
  seed: z.number().int().nonnegative().max(2 ** 48).optional(),
  benchmarkId: z.string().optional(),
  recipeId: z.string().optional(),
});

/** Generate (or dry-run) one shot's keyframe or clip through its recipe. One GPU job at a time. */
export async function POST(request: Request, context: { params: Promise<{ id: string; shotId: string }> }) {
  try {
    const { id, shotId } = await context.params;
    return NextResponse.json(await generateShot(id, shotId, Body.parse(await request.json())));
  } catch (error) {
    return errorResponse(error);
  }
}
