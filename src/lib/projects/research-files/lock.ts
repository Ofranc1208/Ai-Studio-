/**
 * One Master Brief generation per project.
 * A lock file survives a hot reload. A dead process or a lock older than 20 minutes is cleared.
 * Must not: start a second paid run, or keep the lock after the run ends.
 */
import { open, readFile, rm } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { projectFile } from "../store";

const LOCK = "master-brief.lock";
const STALE_MS = 20 * 60 * 1000;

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

/** Holds the lock until the returned function runs. A live lock throws status 409. */
export async function acquireBriefLock(projectId: string): Promise<() => Promise<void>> {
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
      if (attempt === 0 && !(await lockIsLive(file))) {
        await rm(file, { force: true });
        continue;
      }
      throw new StudioError("validation", "A brief is already being generated for this project.", 409);
    }
  }
  throw new StudioError("validation", "A brief is already being generated for this project.", 409);
}
