import { NextResponse } from "next/server";
import { readActor } from "@/lib/actors/store";
import { StudioError } from "@/lib/comfy/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const actor = await readActor(id);
    return NextResponse.json({ actor });
  } catch (error) {
    const status = error instanceof StudioError ? 400 : 404;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status },
    );
  }
}
