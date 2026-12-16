/**
 * Run records for Mode B. The orchestrator re-exports these types.
 * Must not: read the project, call a model, or assemble a Director document.
 */
import { createHash } from "node:crypto";
import type { Usage } from "@/lib/cost/pricing";
import type { CardSelection } from "@/lib/knowledge/cards";
import type { TaskId } from "../tasks";

export const RUN_SCHEMA = "studio.task-run.v1";

export type Attempt = { attempt: number; ok: boolean; problems: string[]; error: string | null; usage: Usage | null };
export type TaskRun = {
  schema: typeof RUN_SCHEMA;
  runId: string;
  taskId: TaskId;
  version: string;
  layer: string;
  model: string;
  at: string;
  inputHash: string;
  /** Output hash of each dependency this run read. */
  upstream: Partial<Record<TaskId, string>>;
  knowledge: CardSelection["manifest"];
  status: "ok" | "failed";
  output: unknown;
  outputHash: string | null;
  problems: string[];
  attempts: Attempt[];
  /** Charged by the ledger for this run (exact or conservative); null when a charge is still outstanding. */
  costUsd: number | null;
};

export type TaskState = { id: TaskId; layer: string; model: string; state: "fresh" | "stale" | "missing" | "failed" | "waiting"; why: string; run: TaskRun | null };

export type RunDeps = { doFetch?: typeof fetch; at?: string };

export type PlanEstimate = {
  tasks: Array<{ id: TaskId; model: string; worstUsd: number; worstWithRetriesUsd: number; inputKnown: boolean }>;
  worstUsd: number;
  worstWithRetriesUsd: number;
  spentUsd: number;
  outstandingUsd: number;
  targetUsd: number;
  maxUsd: number;
};

export const sha = (v: unknown) => createHash("sha256").update(typeof v === "string" ? v : JSON.stringify(v)).digest("hex");
