import { NextResponse } from "next/server";
import { z } from "zod";
import { importDirector } from "@/lib/director/apply";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const Body = z.object({ text: z.string().min(1).max(400_000), dryRun: z.boolean().default(true) });

/** New project from a Director paste. dryRun (default) previews without writing. */
export async function POST(request: Request) {
  try {
    const { text, dryRun } = Body.parse(await request.json());
    const r = await importDirector(null, text, { dryRun });
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  } catch (error) {
    return errorResponse(error);
  }
}
