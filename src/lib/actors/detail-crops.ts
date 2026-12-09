/**
 * Facial and hair details cut from an existing angle. No image model, no new
 * pixels. A crop that would be smaller than 64px, or whose source angle is
 * missing, is skipped.
 */
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { resolveFfmpeg, runProcess } from "@/lib/editor/media";
import { imageDims } from "@/lib/media/normalize";
import { currentVersion } from "./angles";
import { addPackVersion } from "./generate-pack";
import { CROP_DETAIL_IDS } from "./packs";
import type { Actor, Angle } from "./schema";
import { actorDir, readActor } from "./store";

type Box = [number, number, number, number];
type CropSpec = { id: (typeof CROP_DETAIL_IDS)[number]; source: Angle; box: Box };

/** Fractions of a head-and-shoulders studio frame: x, y, width, height. */
export const DETAIL_CROPS: readonly CropSpec[] = [
  { id: "face-front", source: "front", box: [0.14, 0.02, 0.72, 0.46] },
  { id: "eyes", source: "front", box: [0.22, 0.16, 0.56, 0.12] },
  { id: "eyebrows", source: "front", box: [0.22, 0.12, 0.56, 0.08] },
  { id: "nose", source: "front", box: [0.38, 0.22, 0.24, 0.14] },
  { id: "lips", source: "front", box: [0.34, 0.32, 0.32, 0.09] },
  { id: "skin", source: "front", box: [0.16, 0.26, 0.22, 0.14] },
  { id: "hairline", source: "front", box: [0.18, 0.00, 0.64, 0.16] },
  { id: "hair-front", source: "front", box: [0.10, 0.00, 0.80, 0.28] },
  { id: "hair-texture", source: "front", box: [0.28, 0.00, 0.44, 0.14] },
  { id: "face-side", source: "profile", box: [0.08, 0.02, 0.84, 0.48] },
  { id: "hair-side", source: "profile", box: [0.12, 0.00, 0.76, 0.30] },
  { id: "hair-back", source: "back", box: [0.14, 0.00, 0.72, 0.40] },
];

export function cropPixels(width: number, height: number, box: Box): { w: number; h: number; x: number; y: number } | null {
  const w = Math.floor(width * box[2]);
  const h = Math.floor(height * box[3]);
  const x = Math.max(0, Math.min(width - w, Math.floor(width * box[0])));
  const y = Math.max(0, Math.min(height - h, Math.floor(height * box[1])));
  if (w < 64 || h < 64 || x + w > width || y + h > height) return null;
  return { w, h, x, y };
}

async function cut(bytes: Buffer, box: Box): Promise<Buffer | null> {
  const dims = imageDims(bytes);
  if (!dims) return null;
  const px = cropPixels(dims.width, dims.height, box);
  if (!px) return null;
  const dir = await mkdtemp(path.join(tmpdir(), "studio-crop-"));
  try {
    const src = path.join(dir, "in.png");
    const out = path.join(dir, "out.png");
    await writeFile(src, bytes);
    const r = await runProcess(resolveFfmpeg().path, ["-y", "-v", "error", "-i", src, "-vf", `crop=${px.w}:${px.h}:${px.x}:${px.y}`, "-frames:v", "1", out], 60_000);
    if (r.code !== 0) return null;
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Crop one actor's details. An existing current file is left in place. */
export async function extractDetailCrops(actorId: string): Promise<{ made: string[]; skipped: string[] }> {
  const actor = await readActor(actorId);
  const made: string[] = [];
  const skipped: string[] = [];
  for (const spec of DETAIL_CROPS) {
    const cur = currentVersion(actor.packs?.detail?.[spec.id]);
    if (cur) {
      skipped.push(spec.id);
      continue;
    }
    const source = await sourceBytes(actor, spec.source);
    if (!source) {
      skipped.push(spec.id);
      continue;
    }
    const bytes = await cut(source.bytes, spec.box);
    if (!bytes) {
      skipped.push(spec.id);
      continue;
    }
    await addPackVersion(actorId, "detail", spec.id, { bytes, ext: ".png" }, {
      recipeId: "frame-crop",
      prompt: `Cropped from the existing ${spec.source} angle (${source.file}). Not a new generation.`,
    });
    made.push(spec.id);
  }
  return { made, skipped };
}

async function sourceBytes(actor: Actor, angle: Angle): Promise<{ file: string; bytes: Buffer } | null> {
  const cur = currentVersion(actor.angles[angle]);
  const file = cur?.file ?? (angle === "front" ? actor.references.masterPortrait : null);
  if (!file) return null;
  const bytes = await readFile(path.join(actorDir(actor.id), file)).catch(() => null);
  return bytes ? { file, bytes } : null;
}
