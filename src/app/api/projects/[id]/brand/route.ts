import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { setBrand } from "@/lib/projects/locations";

export const dynamic = "force-dynamic";

/** { brandId }: the project's brand (its profile rules go into every prompt). */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { brandId } = z.object({ brandId: z.string().min(1).max(60).nullable() }).parse(await request.json());
    return NextResponse.json({ project: await setBrand((await context.params).id, brandId) });
  } catch (error) {
    return errorResponse(error);
  }
}
