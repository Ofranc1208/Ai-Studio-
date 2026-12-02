import { NextResponse } from "next/server";
import { runTechnicalValidation } from "@/lib/ugc/review";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ clip: await runTechnicalValidation(id) });
  } catch (error) {
    return errorResponse(error);
  }
}
