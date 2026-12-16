import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { StoryPatchSchema } from "@/lib/stories/schema";
import { deleteStory, patchStory, readStory } from "@/lib/stories/store";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const story = await readStory(id);
    return NextResponse.json({ story });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const raw = await request.json();
    StoryPatchSchema.parse(raw);
    // Pass the raw object. The parsed copy fills every omitted field with a default, and those defaults would erase stored evaluation and ledger refs.
    const story = await patchStory(id, raw);
    return NextResponse.json({ story });
  } catch (error) {
    return errorResponse(error);
  }
}

const DeleteBody = z.object({ confirmId: z.string() });

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const body = DeleteBody.parse(await request.json());
    if (body.confirmId !== id) {
      return NextResponse.json({ error: "Type the story id to confirm deletion." }, { status: 400 });
    }
    await deleteStory(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}