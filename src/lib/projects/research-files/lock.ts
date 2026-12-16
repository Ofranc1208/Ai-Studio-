/**
 * One Master Brief generation per project.
 * A lock file survives a hot reload. A dead process, or a lock that cannot be read, is cleared.
 * A living process keeps the lock however old the file is.
 * Must not: start a second paid run, clear a live execution, or keep the lock after the run ends.
 */
import { open, readFile, rm } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { projectFile } from "../store";

const LOCK = "master-brief.lock";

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
    const row = JSON.parse(await readFile(file, "utf8")) as { pid?: unknown };
    return typeof row.pid === "number" && pidAlive(row.pid);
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
