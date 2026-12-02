import { NextResponse } from "next/server";
import { readActor, writeActor } from "@/lib/actors/store";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  decision: z.enum(["approved", "rejected"]),
  by: z.string().min(1).default("Oscar"),
  notes: z.string().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await request.json());
    const actor = await readActor(id);
    if (actor.approval.status !== "pending_review") {
      return NextResponse.json(
        { error: "Only pending_review actors can be approved or rejected." },
        { status: 400 },
      );
    }
    const now = new Date().toISOString();
    actor.approval = { status: body.decision, by: body.by, at: now, notes: body.notes };
    actor.updatedAt = now;
    actor.productionHistory.push({ at: now, event: body.decision, detail: body.notes });
    const saved = await writeActor(actor);
    return NextResponse.json({ actor: saved });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    );
  }
}
