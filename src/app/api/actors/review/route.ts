import { NextResponse } from "next/server";
import { z } from "zod";
import { ANGLES } from "@/lib/actors/schema";
import { PACK_NAMES } from "@/lib/actors/packs";
import { decideReviewItem, reviewQueue } from "@/lib/actors/review";
import { errorResponse } from "@/lib/http/responses";
import { DecisionBodySchema } from "@/lib/quality/approval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Everything in the actor library that still needs a person's decision. */
export async function GET() {
  try {
    return NextResponse.json({ items: await reviewQueue() });
  } catch (error) {
    return errorResponse(error);
  }
}

const Target = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("master") }),
  z.object({ kind: z.literal("angle"), angle: z.enum(ANGLES) }),
  z.object({ kind: z.literal("pack"), pack: z.enum(PACK_NAMES), id: z.string().min(1).max(80) }),
  z.object({ kind: z.literal("sample") }),
  z.object({ kind: z.literal("voice"), voiceId: z.string().min(1).max(120) }),
]);
const Body = DecisionBodySchema.extend({ actorId: z.string().min(1).max(120), target: Target });

/** One decision. The reviewer is named; without authority it is recorded as the owner's own decision. */
export async function POST(request: Request) {
  try {
    const { actorId, target, ...decision } = Body.parse(await request.json());
    await decideReviewItem(actorId, target, decision);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
