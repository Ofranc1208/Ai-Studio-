import { NextResponse } from "next/server";
import { z } from "zod";
import { readActor, writeActor } from "@/lib/actors/store";
import { reviewActorReference } from "@/lib/actors/approval";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  decision: z.enum(["approved", "rejected"]),
  by: z.string().min(1).default("Oscar"),
  notes: z.string().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    const actor = await reviewActorReference(await readActor(id), body);
    return NextResponse.json({ actor: await writeActor(actor) });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
