/**
 * Per-brand topic editorial on D: (Layer B for Creative Studio).
 * Authoritative runtime path: brandsRoot()/<brandId>/topic-editorial.md
 * Repo seeds: docs/reference/seeds/topic-editorial/<brandId>.md (install only; never overwrite D:).
 */
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { brandsRoot } from "@/lib/storage/roots";

export function brandTopicEditorialPath(brandId: string): string {
  return path.join(brandsRoot(), brandId, "topic-editorial.md");
}

function repoSeedPath(brandId: string): string {
  return path.join(process.cwd(), "docs/reference/seeds/topic-editorial", `${brandId}.md`);
}

/** Read owner editorial from D: when the file exists. */
export async function readBrandTopicEditorial(brandId: string): Promise<string> {
  if (!brandId.trim()) return "";
  try {
    const raw = await readFile(brandTopicEditorialPath(brandId), "utf8");
    const body = raw.replace(/^\uFEFF/, "").trim();
    return body.replace(/^# .+\n+/m, "").trim();
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return "";
    throw new StudioError("validation", "The brand topic editorial could not be read.");
  }
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

/**
 * Copy repo seed to D: only when the brand file is missing.
 * Returns true when a file was written. Never overwrites owner edits.
 */
export async function installBrandTopicEditorialSeedIfMissing(brandId: string): Promise<boolean> {
  const dest = brandTopicEditorialPath(brandId);
  if (await exists(dest)) return false;
  const seed = repoSeedPath(brandId);
  if (!(await exists(seed))) return false;
  const content = await readFile(seed, "utf8");
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, content.replace(/^\uFEFF/, ""), "utf8");
  return true;
}
