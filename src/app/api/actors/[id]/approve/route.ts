import { NextResponse } from "next/server";
import { readActor, writeActor } from "@/lib/actors/store";
import { reviewActorReference } from "@/lib/actors/approval";
import { errorResponse } from "@/lib/http/responses";
import { DecisionBodySchema } from "@/lib/quality/approval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";


export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = DecisionBodySchema.parse(await request.json());
    const actor = await reviewActorReference(await readActor(id), body);
    return NextResponse.json({ actor: await writeActor(actor) });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
