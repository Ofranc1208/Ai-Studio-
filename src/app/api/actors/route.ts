import { NextResponse } from "next/server";
import { CreateActorInput } from "@/lib/actors/schema";
import { createActor, listActors } from "@/lib/actors/store";
import { StudioError } from "@/lib/comfy/errors";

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
    const status = error instanceof StudioError && error.kind === "validation" ? 400 : 400;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status },
    );
  }
}
