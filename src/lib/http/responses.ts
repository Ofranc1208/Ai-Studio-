/** Shared HTTP helpers for route handlers: error mapping and byte-range file responses. */
import { NextResponse } from "next/server";
import { readFile, stat } from "node:fs/promises";
import { ZodError } from "zod";
import { StudioError } from "@/lib/comfy/errors";

export function errorResponse(error: unknown, fallbackStatus = 500): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, { status: 400 });
  }
  const message = error instanceof Error ? error.message : String(error);
  const status = error instanceof StudioError && typeof error.status === "number"
    ? error.status
    : error instanceof StudioError && (error.kind === "validation" || error.kind === "license")
      ? 400
      : fallbackStatus;
  return NextResponse.json({ error: message }, { status });
}

const TYPES: Record<string, string> = {
  mp4: "video/mp4",
  wav: "audio/wav",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  json: "application/json",
};

export function contentTypeFor(file: string): string {
  return TYPES[file.toLowerCase().split(".").pop() ?? ""] ?? "application/octet-stream";
}

function etagFor(size: number, mtimeMs: number): string {
  return `"${size.toString(16)}-${Math.round(mtimeMs).toString(16)}"`;
}

const REVALIDATE = "private, max-age=0, must-revalidate";

/** Serve a file with HTTP Range support so <video>/<audio> can seek (RFC 9110 §14). Unchanged files get 304 via ETag so a grid refresh does not re-download every portrait. */
export async function fileResponse(request: Request, fullPath: string, fileName: string): Promise<Response> {
  const st = await stat(fullPath);
  const type = contentTypeFor(fileName);
  const etag = etagFor(st.size, st.mtimeMs);
  const base = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": REVALIDATE, ETag: etag };
  if (!request.headers.get("range") && request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag, "Cache-Control": REVALIDATE } });
  }
  const data = await readFile(fullPath);
  const range = request.headers.get("range");
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  if (!m || (m[1] === "" && m[2] === "")) {
    return new Response(new Uint8Array(data), { headers: { ...base, "Content-Length": String(data.length) } });
  }
  let start = m[1] === "" ? Math.max(0, data.length - Number(m[2])) : Number(m[1]);
  let end = m[1] !== "" && m[2] !== "" ? Number(m[2]) : data.length - 1;
  end = Math.min(end, data.length - 1);
  if (start > end || start >= data.length) {
    return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${data.length}` } });
  }
  start = Math.max(0, start);
  const chunk = data.subarray(start, end + 1);
  return new Response(new Uint8Array(chunk), {
    status: 206,
    headers: { ...base, "Content-Length": String(chunk.length), "Content-Range": `bytes ${start}-${end}/${data.length}` },
  });
}
