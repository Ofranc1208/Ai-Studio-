import { NextResponse } from "next/server";
import { ledgerTotals } from "@/lib/cost/ledger";
import { errorResponse } from "@/lib/http/responses";
import { readProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

/** AI spend for one project (one video) from its append-only ledger: spent, in flight, unknown, by task, against the budget. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const p = await readProject((await context.params).id);
    return NextResponse.json(await ledgerTotals({ projectId: p.id }));
  } catch (error) {
    return errorResponse(error);
  }
}
