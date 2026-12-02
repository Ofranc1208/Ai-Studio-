import { NextResponse } from "next/server";
import { z } from "zod";
import { importDirector } from "@/lib/director/apply";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const Body = z.object({ text: z.string().min(1).max(400_000), dryRun: z.boolean().default(true) });

/** Apply a Director paste to this project (brief, claims, lines, shots, optional edit). dryRun (default) previews. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { text, dryRun } = Body.parse(await request.json());
    const r = await importDirector((await context.params).id, text, { dryRun });
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  } catch (error) {
    return errorResponse(error);
  }
}
