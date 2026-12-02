import { NextResponse } from "next/server";
import { ugcDir } from "@/lib/ugc/store";
import { resolveUnder } from "@/lib/storage/paths";
import { fileResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

const ALLOWED = /^[A-Za-z0-9._-]+$/;

export async function GET(request: Request, context: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await context.params;
  if (!ALLOWED.test(file)) return NextResponse.json({ error: "Invalid file name." }, { status: 400 });
  try {
    return await fileResponse(request, resolveUnder(ugcDir(id), file), file);
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
