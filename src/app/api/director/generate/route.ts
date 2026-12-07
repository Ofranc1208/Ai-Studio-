import { NextResponse } from "next/server";
import { z } from "zod";
import { directorJobModels, directorLlm, generateDirector } from "@/lib/director/llm";
import { errorResponse } from "@/lib/http/responses";
import { readProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";
export const maxDuration = 900;

/** Whether the Director LLM is enabled (provider and model only; never the key). */
export async function GET() {
  const llm = directorLlm("writer");
  return NextResponse.json({
    enabled: Boolean(llm),
    provider: llm?.provider ?? null,
    model: llm?.model ?? null,
    jobs: llm ? directorJobModels(llm.provider) : null,
  });
}

const Body = z.object({
  subject: z.string().max(2000).optional(),
  facts: z.string().max(20_000).default(""),
  profile: z.string().max(40).nullish(),
  brandId: z.string().max(80).nullish(),
  /** When set, the project's topic, profile and brand fill whatever the body leaves out. */
  projectId: z.string().max(120).optional(),
});

/** Draft STUDIO BLOCKS from a brief, with the scoring pass. Returns text only; Preview / Apply as usual. */
export async function POST(request: Request) {
  try {
    const b = Body.parse(await request.json());
    const p = b.projectId ? await readProject(b.projectId) : null;
    const subject = (b.subject?.trim() || p?.brief.topic || "").trim();
    if (subject.length < 3) return NextResponse.json({ error: "Describe the subject first (3+ characters)." }, { status: 400 });
    return NextResponse.json(
      await generateDirector({ projectId: p?.id, subject, facts: b.facts, profile: b.profile ?? p?.style?.profile ?? null, brandId: b.brandId ?? p?.brandId ?? null }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
