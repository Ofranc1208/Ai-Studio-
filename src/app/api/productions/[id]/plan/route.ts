import { NextResponse } from "next/server";
import { planAssembly } from "@/lib/productions/assembly";
import { readProduction } from "@/lib/productions/store";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

/** Enforced assembly plan: ordered approved segment files, or 400 listing unapproved inputs. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ plan: await planAssembly(await readProduction(id)) });
  } catch (error) {
    return errorResponse(error);
  }
}
