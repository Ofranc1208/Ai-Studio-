/**
 * One project save at a time, across processes.
 * Purpose: stop two saves from replacing project.json together.
 * Inputs: the lock file path beside that project.
 * Outputs: a release function.
 * Dependencies: the filesystem.
 * Side effects: creates and removes project.json.lock. Does not call a model or a GPU job.
 * Consumers: the project store.
 * Must not: stay held across an OpenAI call, ffmpeg, or a GPU job.
 * Tests: project-lock.file.test.ts.
 */
import { open, readFile, rm } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";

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
export async function acquireLockFile(file: string): Promise<() => Promise<void>> {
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
      throw new StudioError("validation", "This project is being saved by another process. Nothing was written.", 409);
    }
  }
  throw new StudioError("validation", "This project is being saved by another process. Nothing was written.", 409);
}
