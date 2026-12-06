import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { manualDirectorPrompt } from "@/lib/projects/director-prompt";

export const dynamic = "force-dynamic";

const Body = z.object({
  projectId: z.string().max(120).optional(),
  subject: z.string().max(2000).optional(),
  facts: z.string().max(20_000).optional(),
  profile: z.string().max(40).nullish(),
  brandId: z.string().max(80).nullish(),
});

/** The full Director prompt (system text + brief + project facts) for the manual ChatGPT workflow. No LLM call. */
export async function POST(request: Request) {
  try {
    return NextResponse.json(await manualDirectorPrompt(Body.parse(await request.json())));
  } catch (error) {
    return errorResponse(error);
  }
}
