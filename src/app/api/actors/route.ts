import { NextResponse } from "next/server";
import { CreateActorInput } from "@/lib/actors/schema";
import { createActor, listActors } from "@/lib/actors/store";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const actors = await listActors();
  return NextResponse.json({ actors });
}

export async function POST(request: Request) {
  try {
    const body = CreateActorInput.parse(await request.json());
    const actor = await createActor(body);
    return NextResponse.json({ actor }, { status: 201 });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
