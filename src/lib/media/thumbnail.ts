/**
 * Cached downsized JPEGs for library grids. Full master files stay untouched;
 * thumbs live under the OS temp dir so they do not trigger the Next.js watcher.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { resolveFfmpeg, runProcess } from "@/lib/editor/media";
import { sniffImage } from "./normalize";

const MAX = 2;
let active = 0;
const waiters: Array<() => void> = [];

async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX) await new Promise<void>((resolve) => waiters.push(resolve));
  active += 1;
  try {
    return await fn();
  } finally {
    active -= 1;
    waiters.shift()?.();
  }
}

function cacheDir(): string {
  return path.join(os.tmpdir(), "ai-production-studio-thumbs");
}

function cacheFile(fullPath: string, mtimeMs: number, size: number, width: number): string {
  const key = createHash("sha256").update(`${fullPath}|${mtimeMs}|${size}|${width}`).digest("hex").slice(0, 32);
  return path.join(cacheDir(), `${key}.jpg`);
}

function findWingetFfmpeg(): string | null {
  const rootDir = path.join(process.env.LOCALAPPDATA ?? "", "Microsoft", "WinGet", "Packages");
  if (!existsSync(rootDir)) return null;
  try {
    const binName = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
    for (const pkg of readdirSync(rootDir)) {
      if (!/ffmpeg/i.test(pkg)) continue;
      const pkgDir = path.join(rootDir, pkg);
      for (const ent of readdirSync(pkgDir, { withFileTypes: true })) {
        const bin = path.join(pkgDir, ent.name, "bin", binName);
        if (existsSync(bin)) return bin;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function ffmpegBin(): string {
  try {
    return resolveFfmpeg().path;
  } catch {
    const found = findWingetFfmpeg();
    if (found) return found;
    throw new StudioError("validation", "ffmpeg not found; cannot build a thumbnail.");
  }
}

/** A JPEG no wider than `width` (height follows). Cached by source path, size and mtime. */
export async function thumbnailJpeg(fullPath: string, width: number): Promise<Buffer> {
  const st = await stat(fullPath);
  const dest = cacheFile(fullPath, st.mtimeMs, st.size, width);
  try {
    const cached = await readFile(dest);
    if (cached.length > 0) return cached;
  } catch {
    /* build it */
  }
  const srcBytes = await readFile(fullPath);
  if (!sniffImage(srcBytes)) throw new StudioError("validation", "Not an image.");
  await mkdir(cacheDir(), { recursive: true });
  const tmp = `${dest}.${process.pid}.tmp.jpg`;
  const vf = `scale=${width}:-2:force_original_aspect_ratio=decrease:flags=lanczos,format=yuvj420p`;
  try {
    await slot(async () => {
      const r = await runProcess(ffmpegBin(), ["-y", "-v", "error", "-i", fullPath, "-vf", vf, "-frames:v", "1", "-q:v", "5", tmp], 30_000);
      if (r.code !== 0) throw new StudioError("unknown", `Could not build a thumbnail: ${r.stderr.trim().split("\n").pop() ?? "ffmpeg failed"}`);
    });
    const out = await readFile(tmp);
    await writeFile(dest, out);
    return out;
  } finally {
    await unlink(tmp).catch(() => undefined);
  }
}

export function thumbnailAvailable(): boolean {
  try {
    ffmpegBin();
    return true;
  } catch {
    return false;
  }
}
