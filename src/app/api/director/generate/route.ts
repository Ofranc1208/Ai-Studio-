import { NextResponse } from "next/server";
import { z } from "zod";
import { directorLlm, generateDirector } from "@/lib/director/llm";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";
export const maxDuration = 900;

/** Whether the Director LLM is enabled (provider and model only; never the key). */
export async function GET() {
  const llm = directorLlm();
  return NextResponse.json({ enabled: Boolean(llm), provider: llm?.provider ?? null, model: llm?.model ?? null });
}

const Body = z.object({ subject: z.string().min(3).max(2000), facts: z.string().max(20_000).default("") });

/** Draft STUDIO BLOCKS from a brief, with the scoring pass. Returns text only; Preview / Apply as usual. */
export async function POST(request: Request) {
  try {
    return NextResponse.json(await generateDirector(Body.parse(await request.json())));
  } catch (error) {
    return errorResponse(error);
  }
}
