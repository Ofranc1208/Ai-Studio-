import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { sniffImage } from "./normalize";
import { ffmpegBin, thumbnailAvailable, thumbnailJpeg } from "./thumbnail";
import { runProcess } from "@/lib/editor/media";

const hasFfmpeg = thumbnailAvailable();

async function makePng(file: string, w = 640, h = 960): Promise<void> {
  const r = await runProcess(ffmpegBin(), ["-y", "-v", "error", "-f", "lavfi", "-i", `color=c=blue:s=${w}x${h}`, "-frames:v", "1", file], 30_000);
  if (r.code !== 0) throw new Error(r.stderr);
}

describe("thumbnailJpeg", () => {
  it.skipIf(!hasFfmpeg)("returns a smaller JPEG and reuses the cache", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "thumb-src-"));
    const src = path.join(dir, "master.png");
    await makePng(src, 1024, 1536);
    const a = await thumbnailJpeg(src, 360);
    expect(sniffImage(a)).toBe("jpg");
    expect(a.length).toBeGreaterThan(100);
    expect(a.length).toBeLessThan(80_000);
    const b = await thumbnailJpeg(src, 360);
    expect(b.equals(a)).toBe(true);
  });
});
