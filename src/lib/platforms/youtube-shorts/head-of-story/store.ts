/**
 * YouTube Shorts brief files and the one-at-a-time generation lock.
 * Purpose: keep the current brief, the previous brief, and revision copies under the project.
 * Inputs: a project id and a brief object.
 * Outputs: the saved brief, or null when none exists. A live lock throws 409.
 * Dependencies: atomic JSON writes and the brief schema.
 * Side effects: files under platforms/youtube-shorts/, and youtube-shorts-brief.lock.
 * Consumers: generate, review, and freshness.
 * Must not: delete a brief because a newer one failed, or overwrite a file whose revision changed.
 * Tests: integration.test.ts.
 */
import { copyFile, open, readFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { StudioError } from "@/lib/comfy/errors";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { projectFile } from "@/lib/projects/store";
import { ShortsBriefSchema, type ShortsBrief } from "./contract";

const DIR = "platforms/youtube-shorts";
const CURRENT = `${DIR}/content-brief.v1.json`;
const PREVIOUS = `${DIR}/content-brief.previous.json`;
const FAILURE = `${DIR}/generation-failure.json`;
const LOCK = "youtube-shorts-brief.lock";

export type ShortsFailure = {
  at: string;
  stage: "contract" | "rules" | "provider";
  summary: string;
  issues: string[];
  reply: string;
};

const SECRET = /sk-[A-Za-z0-9_-]{8,}|Bearer\s+\S+/g;

function diagnosticReply(reply: string): string {
  return reply.replace(SECRET, "[redacted]").slice(0, 12_000);
}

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

export async function readShortsFailure(projectId: string): Promise<ShortsFailure | null> {
  try {
    const value = JSON.parse(await readFile(projectFile(projectId, FAILURE), "utf8")) as Partial<ShortsFailure>;
    if (!value || (value.stage !== "contract" && value.stage !== "rules" && value.stage !== "provider")) return null;
    if (typeof value.summary !== "string" || !Array.isArray(value.issues)) return null;
    return {
      at: typeof value.at === "string" ? value.at : "",
      stage: value.stage,
      summary: value.summary,
      issues: value.issues.filter((issue): issue is string => typeof issue === "string"),
      reply: typeof value.reply === "string" ? value.reply : "",
    };
  } catch {
    return null;
  }
}

/** Records why a generation was refused. It does not replace a saved brief. */
export async function writeShortsFailure(projectId: string, failure: ShortsFailure): Promise<void> {
  await writeJsonAtomic(projectFile(projectId, FAILURE), { ...failure, reply: diagnosticReply(failure.reply) });
}

export async function clearShortsFailure(projectId: string): Promise<void> {
  await rm(projectFile(projectId, FAILURE), { force: true });
}

export async function shortsFileHash(projectId: string): Promise<string> {
  try {
    const raw = await readFile(projectFile(projectId, CURRENT), "utf8");
    return createHash("sha256").update(raw).digest("hex");
  } catch {
    return "";
  }
}

/** Copy the current file aside, even when it does not match the live contract, then write the new current file. */
export async function writeShortsBrief(projectId: string, brief: ShortsBrief): Promise<ShortsBrief> {
  const saved = ShortsBriefSchema.parse(brief);
  const source = projectFile(projectId, CURRENT);
  try {
    await readFile(source);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await copyFile(source, projectFile(projectId, `${DIR}/content-brief.rev.${stamp}.json`));
    await copyFile(source, projectFile(projectId, PREVIOUS));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw error;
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
