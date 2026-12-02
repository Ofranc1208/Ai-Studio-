import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

export const sha256 = (data: Buffer | string): string => createHash("sha256").update(data).digest("hex");

export async function sha256File(filePath: string): Promise<string> {
  return sha256(await readFile(filePath));
}

/** sha256 of a file, or "missing" when it cannot be read (a missing input never matches a pin). */
export async function sha256FileOrMissing(filePath: string): Promise<string> {
  try {
    return await sha256File(filePath);
  } catch {
    return "missing";
  }
}
