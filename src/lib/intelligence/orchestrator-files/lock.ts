/**
 * One Mode B run per project. A plan holds the lock and its tasks do not take it again.
 * A lock file survives a hot reload. A dead process or a lock older than 20 minutes is cleared.
 * Must not: start a second paid run, or keep the lock after the run ends.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdir, open, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { projectFile } from "@/lib/projects/store";

const LOCK = "intelligence/run.lock";
const STALE_MS = 20 * 60 * 1000;
const held = new AsyncLocalStorage<Set<string>>();

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function lockIsLive(file: string): Promise<boolean> {
  try {
    const row = JSON.parse(await readFile(file, "utf8")) as { pid?: unknown; at?: unknown };
    if (typeof row.pid !== "number" || !pidAlive(row.pid)) return false;
    const at = typeof row.at === "string" ? Date.parse(row.at) : Number.NaN;
    if (Number.isFinite(at) && Date.now() - at > STALE_MS) return false;
    return true;
  } catch {
    return false;
  }
}

async function acquire(projectId: string): Promise<() => Promise<void>> {
  const file = projectFile(projectId, LOCK);
  await mkdir(path.dirname(file), { recursive: true });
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
      if (attempt === 0 && !(await lockIsLive(file))) {
        await rm(file, { force: true });
        continue;
      }
      throw new StudioError("validation", "A plan is already running for this project.", 409);
    }
  }
  throw new StudioError("validation", "A plan is already running for this project.", 409);
}

/** Runs `fn` under the project lock. A call already inside that lock does not take it again. */
export async function withRunLock<T>(projectId: string, fn: () => Promise<T>): Promise<T> {
  const current = held.getStore();
  if (current?.has(projectId)) return fn();
  const release = await acquire(projectId);
  const next = new Set(current);
  next.add(projectId);
  try {
    return await held.run(next, fn);
  } finally {
    await release();
  }
}
