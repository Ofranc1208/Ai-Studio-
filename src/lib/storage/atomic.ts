import { access, mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

export async function writeJsonAtomic(filePath: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${randomBytes(6).toString("hex")}.tmp`;
  const body = JSON.stringify(value, null, 2) + "\n";
  await writeFile(tmp, body, { encoding: "utf8" });
  await rename(tmp, filePath);
}

export async function writeBufferAtomic(filePath: string, data: Buffer): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${randomBytes(6).toString("hex")}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, filePath);
}

/** Like writeBufferAtomic but refuses to replace an existing file (no silent overwrite of assets). */
export async function writeBufferExclusive(filePath: string, data: Buffer): Promise<void> {
  try {
    await access(filePath);
  } catch {
    await writeBufferAtomic(filePath, data);
    return;
  }
  throw new Error(`Refusing to overwrite existing file ${filePath}`);
}

/** Move an existing file aside (never delete) and return the new name, or null if nothing was there. */
export async function supersedeFile(filePath: string, stamp = new Date().toISOString().replace(/[:.]/g, "-")): Promise<string | null> {
  try {
    await access(filePath);
  } catch {
    return null;
  }
  const ext = path.extname(filePath);
  const next = `${filePath.slice(0, -ext.length || undefined)}_superseded_${stamp}${ext}`;
  await rename(filePath, next);
  try {
    await access(`${filePath}.json`);
    await rename(`${filePath}.json`, `${next}.json`);
  } catch {
    // no sidecar
  }
  return path.basename(next);
}
