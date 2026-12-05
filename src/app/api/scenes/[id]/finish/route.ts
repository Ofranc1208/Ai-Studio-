import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { finishScene } from "@/lib/scenes/finish";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

const Body = z.object({ creativity: z.union([z.literal(0), z.literal(2)]).default(0) });

/** Finish: Kandinsky 2x. Writes a new `<still>_k2x.png` beside the scene still; the still and its approval are untouched. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { creativity } = Body.parse(await request.json().catch(() => ({})));
    const { finish } = await finishScene(id, creativity);
    return NextResponse.json({ finish, src: `/api/scenes/${id}/media/${finish.output.file}` });
  } catch (error) {
    return errorResponse(error);
  }
}
