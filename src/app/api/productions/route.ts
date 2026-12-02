import { NextResponse } from "next/server";
import { createProduction } from "@/lib/productions/review";
import { listProductions } from "@/lib/productions/store";
import { errorResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ productions: await listProductions() });
}

/** JSON: { id, displayName, projectId?, experimental?, segments: [{ kind: "clip"|"scene", id, note? }] } */
export async function POST(request: Request) {
  try {
    return NextResponse.json({ production: await createProduction(await request.json()) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
