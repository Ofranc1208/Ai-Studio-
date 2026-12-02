import { access, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { UgcClipSchema, type UgcClip } from "./schema";
import { assertSafeId, resolveUnder } from "@/lib/storage/paths";
import { ugcRoot } from "@/lib/storage/roots";
import { writeJsonAtomic } from "@/lib/storage/atomic";

export { ugcRoot };

export function ugcDir(id: string): string {
  return resolveUnder(ugcRoot(), assertSafeId(id));
}

export function ugcMetaPath(id: string): string {
  return path.join(ugcDir(id), "clip.json");
}

export async function ensureUgcRoot(): Promise<{ ok: boolean; path: string; error?: string }> {
  const root = ugcRoot();
  try {
    await mkdir(root, { recursive: true });
    await access(root);
    return { ok: true, path: root };
  } catch (error) {
    return { ok: false, path: root, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function listUgcClips(): Promise<UgcClip[]> {
  const ready = await ensureUgcRoot();
  if (!ready.ok) return [];
  const entries = await readdir(ready.path, { withFileTypes: true });
  const clips: UgcClip[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      clips.push(await readUgcClip(entry.name));
    } catch {
      // Skip unreadable folders.
    }
  }
  return clips.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function readUgcClip(id: string): Promise<UgcClip> {
  const raw = await readFile(ugcMetaPath(id), "utf8");
  return UgcClipSchema.parse(JSON.parse(raw));
}

export async function writeUgcClip(clip: UgcClip): Promise<UgcClip> {
  const parsed = UgcClipSchema.parse(clip);
  try {
    await access(ugcMetaPath(parsed.id));
  } catch {
    await mkdir(ugcDir(parsed.id), { recursive: true });
  }
  await writeJsonAtomic(ugcMetaPath(parsed.id), parsed);
  return parsed;
}

export async function ugcClipExists(id: string): Promise<boolean> {
  try {
    await access(ugcDir(id));
    return true;
  } catch {
    return false;
  }
}

/** Technical report written by the validator, or null if not run yet. */
export async function readTechnicalReport(clip: UgcClip): Promise<Record<string, unknown> | null> {
  if (!clip.quality.technical.reportFile) return null;
  try {
    return JSON.parse(await readFile(resolveUnder(ugcDir(clip.id), clip.quality.technical.reportFile), "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}
