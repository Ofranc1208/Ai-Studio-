import { NextResponse } from "next/server";
import { assemblyState } from "@/lib/productions/assembly";
import { finalApprovalCheck } from "@/lib/productions/review";
import { readProduction } from "@/lib/productions/store";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

/** Production plus live segment gates and effective final approval. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const production = await readProduction(id);
    const { checks } = await assemblyState(production);
    return NextResponse.json({ production, segments: checks, final: await finalApprovalCheck(production) });
  } catch (error) {
    return errorResponse(error, 404);
  }
}
