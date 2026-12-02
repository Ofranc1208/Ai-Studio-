/**
 * Turn an uploaded PNG, JPEG or WEBP into a PNG of an exact size (cover-fit:
 * scale to fill, then centre-crop). Uses the FFmpeg the editor already needs
 * (STUDIO_FFMPEG or PATH); no image library is added.
 */
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { resolveFfmpeg, runProcess } from "@/lib/editor/media";
import { readImageSize } from "./image";

export type ImageFormat = "png" | "jpg" | "webp";

export function sniffImage(b: Buffer): ImageFormat | null {
  if (b.length > 8 && b[0] === 0x89 && b.toString("ascii", 1, 4) === "PNG") return "png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 16 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

/** Pixel size from the header (PNG, JPEG, WEBP); null when unreadable. */
export function imageDims(b: Buffer): { width: number; height: number } | null {
  const f = sniffImage(b);
  if (f === "png" || f === "jpg") return readImageSize(b);
  if (f !== "webp") return null;
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8X" && b.length >= 30) return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  if (kind === "VP8 " && b.length >= 30) return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  if (kind === "VP8L" && b.length >= 25) {
    const bits = b.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

export type Normalized = { png: Buffer; from: { width: number; height: number }; to: { width: number; height: number }; format: ImageFormat; /** Share of the picture cut off to fit the new shape (0 = none). */ cropped: number; upscaled: boolean };

export async function normalizeImage(input: Buffer, to: { width: number; height: number }, maxBytes = 30 * 1024 * 1024): Promise<Normalized> {
  if (input.length > maxBytes) throw new StudioError("validation", `That image is ${(input.length / 1048576).toFixed(0)} MB; the limit is ${Math.round(maxBytes / 1048576)} MB.`);
  const format = sniffImage(input);
  if (!format) throw new StudioError("validation", "Use a PNG, JPG or WEBP image.");
  const from = imageDims(input);
  if (!from || from.width < 16 || from.height < 16) throw new StudioError("validation", "That image could not be read (or is tiny).");
  const dir = await mkdtemp(path.join(tmpdir(), "studio-img-"));
  try {
    const src = path.join(dir, `in.${format}`);
    const out = path.join(dir, "out.png");
    await writeFile(src, input);
    const { width: w, height: h } = to;
    const vf = `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},format=rgb24`;
    const r = await runProcess(resolveFfmpeg().path, ["-y", "-v", "error", "-i", src, "-vf", vf, "-frames:v", "1", out], 60_000);
    if (r.code !== 0) throw new StudioError("validation", `Could not convert that image: ${r.stderr.trim().split("\n").pop() ?? "ffmpeg failed"}`);
    const png = await readFile(out);
    const a = from.width / from.height;
    const b = w / h;
    return { png, from, to, format, cropped: Math.round((1 - Math.min(a / b, b / a)) * 1000) / 1000, upscaled: from.width < w || from.height < h };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Mirror an image left-right (PNG out). Used to make the full-body left side from a mirrored master. */
export async function flipImage(input: Buffer): Promise<Buffer> {
  const kind = sniffImage(input);
  if (!kind) throw new StudioError("validation", "Not a PNG, JPG or WEBP image.");
  const dir = await mkdtemp(path.join(tmpdir(), "studio-flip-"));
  try {
    const src = path.join(dir, `in.${kind}`);
    const out = path.join(dir, "out.png");
    await writeFile(src, input);
    const r = await runProcess(resolveFfmpeg().path, ["-y", "-v", "error", "-i", src, "-vf", "hflip", "-frames:v", "1", out], 60_000);
    if (r.code !== 0) throw new StudioError("validation", `Could not mirror the image: ${r.stderr.slice(0, 300)}`);
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
