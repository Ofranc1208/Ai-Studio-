/**
 * Local Creative Studio trace (generation and evaluation). Not model training.
 * File: <library>/ai-ledger/creative-studio.jsonl
 */
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { managedLibraryRoot } from "@/lib/storage/roots";

export function creativeStudioTracePath(): string {
  return path.join(managedLibraryRoot(), "ai-ledger", "creative-studio.jsonl");
}

export async function appendCreativeTrace(row: Record<string, unknown>): Promise<void> {
  const file = creativeStudioTracePath();
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, `${JSON.stringify({ at: new Date().toISOString(), ...row })}\n`, "utf8");
}
