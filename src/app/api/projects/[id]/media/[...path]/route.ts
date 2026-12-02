import { NextResponse } from "next/server";
import { fileResponse } from "@/lib/http/responses";
import { projectFile } from "@/lib/projects/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEGMENT = /^[a-zA-Z0-9._-]+$/;

/** Serve a file inside one project folder (renders, takes, refs). */
export async function GET(request: Request, context: { params: Promise<{ id: string; path: string[] }> }) {
  const { id, path: parts } = await context.params;
  if (!parts.length || !parts.every((p) => SEGMENT.test(p) && p !== "..")) return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  try {
    return await fileResponse(request, projectFile(id, parts.join("/")), parts[parts.length - 1]!);
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
