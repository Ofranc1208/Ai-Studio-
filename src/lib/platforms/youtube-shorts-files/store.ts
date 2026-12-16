/**
 * YouTube Shorts brief files and the one-at-a-time generation lock.
 * Purpose: keep the current brief, the previous brief, and revision copies under the project.
 * Inputs: a project id and a brief object.
 * Outputs: the saved brief, or null when none exists. A live lock throws 409.
 * Dependencies: atomic JSON writes and the brief schema.
 * Side effects: files under platforms/youtube-shorts/, and youtube-shorts-brief.lock.
 * Consumers: generate, review, and freshness.
 * Must not: delete a brief because a newer one failed, or overwrite a file whose revision changed.
 * Tests: youtube-shorts.test.ts.
 */
import { open, readFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { StudioError } from "@/lib/comfy/errors";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { projectFile } from "@/lib/projects/store";
import { ShortsBriefSchema, type ShortsBrief } from "./contract";

const DIR = "platforms/youtube-shorts";
const CURRENT = `${DIR}/content-brief.v1.json`;
const PREVIOUS = `${DIR}/content-brief.previous.json`;
const LOCK = "youtube-shorts-brief.lock";

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function readOne(projectId: string, rel: string): Promise<ShortsBrief | null> {
  try {
    return ShortsBriefSchema.parse(JSON.parse(await readFile(projectFile(projectId, rel), "utf8")));
  } catch {
    return null;
  }
}

export function readShortsBrief(projectId: string): Promise<ShortsBrief | null> {
  return readOne(projectId, CURRENT);
}

export function readPreviousShortsBrief(projectId: string): Promise<ShortsBrief | null> {
  return readOne(projectId, PREVIOUS);
}

export async function shortsFileHash(projectId: string): Promise<string> {
  try {
    const raw = await readFile(projectFile(projectId, CURRENT), "utf8");
    return createHash("sha256").update(raw).digest("hex");
  } catch {
    return "";
  }
}

/** Copy the current brief aside, then write the new current file. */
export async function writeShortsBrief(projectId: string, brief: ShortsBrief): Promise<ShortsBrief> {
  const saved = ShortsBriefSchema.parse(brief);
  const current = await readOne(projectId, CURRENT);
  if (current) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await writeJsonAtomic(projectFile(projectId, `${DIR}/content-brief.rev.${stamp}.json`), current);
    await writeJsonAtomic(projectFile(projectId, PREVIOUS), current);
  }
  await writeJsonAtomic(projectFile(projectId, CURRENT), saved);
  return saved;
}

/** Replace the current file in place. Used when freshness changes status and the creative text stays. */
export async function replaceShortsBrief(projectId: string, brief: ShortsBrief): Promise<ShortsBrief> {
  const saved = ShortsBriefSchema.parse(brief);
  await writeJsonAtomic(projectFile(projectId, CURRENT), saved);
  return saved;
}

export async function acquireShortsLock(projectId: string): Promise<() => Promise<void>> {
  const file = projectFile(projectId, LOCK);
  const body = JSON.stringify({ pid: process.pid, at: new Date().toISOString() });
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const handle = await open(file, "wx");
      await handle.writeFile(body, "utf8");
      await handle.close();
      return async () => {
        await rm(file, { force: true });
      };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw error;
      let live = false;
      try {
        const row = JSON.parse(await readFile(file, "utf8")) as { pid?: unknown };
        live = typeof row.pid === "number" && pidAlive(row.pid);
      } catch {
        live = false;
      }
      if (attempt === 0 && !live) {
        await rm(file, { force: true });
        continue;
      }
      throw new StudioError("validation", "A YouTube Shorts brief is already being generated for this project.", 409);
    }
  }
  throw new StudioError("validation", "A YouTube Shorts brief is already being generated for this project.", 409);
}

export async function shortsLockHeld(projectId: string): Promise<boolean> {
  try {
    const row = JSON.parse(await readFile(projectFile(projectId, LOCK), "utf8")) as { pid?: unknown };
    return typeof row.pid === "number" && pidAlive(row.pid);
  } catch {
    return false;
  }
}
