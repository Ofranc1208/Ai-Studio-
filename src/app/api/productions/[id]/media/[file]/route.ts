import { NextResponse } from "next/server";
import { productionDir } from "@/lib/productions/store";
import { resolveUnder } from "@/lib/storage/paths";
import { fileResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = /^[a-zA-Z0-9._-]+$/;

export async function GET(request: Request, context: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await context.params;
  if (!ALLOWED.test(file)) return NextResponse.json({ error: "Invalid file name." }, { status: 400 });
  try {
    return await fileResponse(request, resolveUnder(productionDir(id), file), file);
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
