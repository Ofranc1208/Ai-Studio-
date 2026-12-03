import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { fillBrandFromText } from "@/lib/brands/fill";
import { readBrandProfile } from "@/lib/brands/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** { text }: Luna reads pasted brand notes and returns profile fields (not saved; the editor shows them to confirm). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { text } = z.object({ text: z.string().min(1).max(20_000) }).parse(await request.json());
    return NextResponse.json({ fields: await fillBrandFromText(await readBrandProfile((await context.params).id), text) });
  } catch (error) {
    return errorResponse(error);
  }
}
