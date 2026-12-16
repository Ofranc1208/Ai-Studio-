/**
 * Stored Mode B runs. A failed rerun keeps the last successful output.
 * Must not: decide task order, call a model, or change the run schema.
 */
import { appendFile, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { readLedger, type Scope } from "@/lib/cost/ledger";
import { projectFile } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import type { TaskId } from "../tasks";
import { RUN_SCHEMA, type TaskRun } from "./contract";

const runFile = (projectId: string, id: TaskId) => projectFile(projectId, path.posix.join("intelligence", `${id}.json`));
const failureFile = (projectId: string, id: TaskId) => projectFile(projectId, path.posix.join("intelligence", `${id}.last-failure.json`));
const historyFile = (projectId: string) => projectFile(projectId, path.posix.join("intelligence", "history.jsonl"));

export async function readRun(projectId: string, id: TaskId): Promise<TaskRun | null> {
  let text: string;
  try {
    text = await readFile(runFile(projectId, id), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  let r: TaskRun;
  try {
    r = JSON.parse(text) as TaskRun;
  } catch {
    throw new StudioError("validation", `The saved ${id} run is not readable JSON. It was not treated as missing.`);
  }
  if (r.schema !== RUN_SCHEMA) throw new StudioError("validation", `The saved ${id} run is not a ${RUN_SCHEMA} record. It was not treated as missing.`);
  return r;
}

export async function saveRun(projectId: string, r: TaskRun): Promise<void> {
  const prev = r.status === "failed" ? await readRun(projectId, r.taskId) : null;
  const keep = prev?.status === "ok" ? prev : null;
  // A failed rerun must not replace the last successful paid output. The failure is recorded beside it.
  await writeJsonAtomic(runFile(projectId, r.taskId), keep ?? r);
  if (keep) await writeJsonAtomic(failureFile(projectId, r.taskId), { at: r.at, problems: r.problems });
  if (r.status === "ok") await rm(failureFile(projectId, r.taskId), { force: true });
  await mkdir(path.dirname(historyFile(projectId)), { recursive: true });
  await appendFile(historyFile(projectId), `${JSON.stringify({ ...r, output: undefined, keptPrevious: Boolean(keep) })}\n`, "utf8");
}

export async function laterFailure(projectId: string, id: TaskId, run: TaskRun): Promise<string> {
  try {
    const note = JSON.parse(await readFile(failureFile(projectId, id), "utf8")) as { at?: string; problems?: string[] };
    if (!note.at || note.at <= run.at) return "";
    const why = (note.problems ?? []).join(" ") || "the reply was not usable";
    return ` A later rerun failed and this result was kept: ${why}`;
  } catch {
    return "";
  }
}

export async function runCost(scope: Scope, runId: string): Promise<number | null> {
  const entries = await readLedger(scope);
  const ids = new Set(entries.filter((e) => e.kind === "reserve" && e.runId === runId).map((e) => e.id));
  const settles = entries.filter((e) => e.kind === "settle" && ids.has(e.id));
  if (settles.length < ids.size) return null;
  return settles.reduce((a, e) => a + (e.kind === "settle" ? e.chargedUsd : 0), 0);
}
