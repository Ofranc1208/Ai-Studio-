import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { reviewScript } from "@/lib/projects/script-review";
import { readProject, writeProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

const Body = z.object({ decision: z.enum(["approve", "reject"]), by: z.string().min(1).max(80), notes: z.string().max(4000).optional() });

/** The owner's approval of the script's words; any later change to a line makes it ineffective. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const body = Body.parse(await request.json());
    const project = await writeProject(reviewScript(await readProject((await context.params).id), body));
    return NextResponse.json({ script: project.script });
  } catch (error) {
    return errorResponse(error);
  }
}
