/** Append a max-width query to a media URL so the API can serve a cached thumbnail. */
export function withWidth(src: string | null | undefined, width: number): string | null {
  if (!src) return null;
  const sep = src.includes("?") ? "&" : "?";
  return `${src}${sep}w=${width}`;
}

/** Parse and clamp a `w` query param. Null when it is absent or not a usable size. */
export function parseWidthParam(request: Request, min = 32, max = 1280): number | null {
  const raw = new URL(request.url).searchParams.get("w");
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.round(n)));
}
