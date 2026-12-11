/**
 * Local Creative Studio trace (generation and evaluation). Not model training.
 * File: <library>/ai-ledger/creative-studio.jsonl
 */
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { JOB_LIMITS, type DirectorJob } from "@/lib/director/llm";
import { sha256 } from "@/lib/media/hash";
import { managedLibraryRoot } from "@/lib/storage/roots";

export function creativeStudioTracePath(): string {
  return path.join(managedLibraryRoot(), "ai-ledger", "creative-studio.jsonl");
}

/** Model, effort, cap, and the assembled text. No credentials. Token counts stay on the studio ledger. */
export function promptTrace(job: DirectorJob, system: string, user: string, model: string | null): Record<string, unknown> {
  const limits = JOB_LIMITS[job];
  return {
    model,
    effort: limits.effort,
    maxOutputTokens: limits.maxOutputTokens,
    promptSha256: sha256(`${system}\n${user}`),
    system,
    user,
  };
}

export async function appendCreativeTrace(row: Record<string, unknown>): Promise<void> {
  const file = creativeStudioTracePath();
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, `${JSON.stringify({ at: new Date().toISOString(), ...row })}\n`, "utf8");
}
