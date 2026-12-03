import { NextResponse } from "next/server";
import { z } from "zod";
import { createVoice, listVoices } from "@/lib/voices/store";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ voices: await listVoices() });
}

const CreateBody = z.object({
  id: z.string(),
  displayName: z.string().min(1),
  actorId: z.string().nullable().optional(),
  speaker: z.string().min(1),
  language: z.string().min(1),
  instruct: z.string().optional(),
  seed: z.number().int().nonnegative().max(2 ** 31).optional(),
  engineId: z.string().optional(),
  role: z.enum(["primary", "local"]).optional(),
  external: z.object({ provider: z.string().min(1), model: z.string().default(""), license: z.string().min(1) }).optional(),
});

export async function POST(request: Request) {
  try {
    const body = CreateBody.parse(await request.json());
    const voice = await createVoice(body);
    return NextResponse.json({ voice }, { status: 201 });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
