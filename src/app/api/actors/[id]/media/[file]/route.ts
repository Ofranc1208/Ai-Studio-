import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { actorDir } from "@/lib/actors/store";
import { resolveUnder } from "@/lib/storage/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = /^[a-zA-Z0-9._-]+$/;

export async function GET(_request: Request, context: { params: Promise<{ id: string; file: string }> }) {
  try {
    const { id, file } = await context.params;
    if (!ALLOWED.test(file)) {
      return NextResponse.json({ error: "Invalid file name." }, { status: 400 });
    }
    const full = resolveUnder(actorDir(id), file);
    const data = await readFile(full);
    const ext = file.toLowerCase().split(".").pop();
    const type = ext === "png" ? "image/png" : ext === "jpg" || ext === "jpeg" ? "image/jpeg" : "application/octet-stream";
    return new NextResponse(data, { headers: { "Content-Type": type, "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
