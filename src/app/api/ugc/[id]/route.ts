import { NextResponse } from "next/server";
import { readUgcClip } from "@/lib/ugc/store";
import { StudioError } from "@/lib/comfy/errors";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const clip = await readUgcClip(id);
    return NextResponse.json({ clip });
  } catch (error) {
    const message = error instanceof StudioError || error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
