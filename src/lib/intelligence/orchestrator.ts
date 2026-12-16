/**
 * Mode B coordinator. The single-pass Director in director/llm.ts stays mode A1.
 *
 * This file sequences a plan: approval, the one-attempt cost check, task order, and stop on failure.
 * worstUsd is one attempt at the output cap. It is not the maximum once retries are allowed.
 * The ledger refuses a later call, including a retry, that would pass the production maximum.
 * Supporting work lives in orchestrator-files/:
 * contract (run records), persist (run files), context (project facts), state (freshness),
 * execute (one model call), budget (the estimate), assemble (the Director document).
 *
 * Must not: build context, hash inputs, call the model, write run files, or assemble the document itself.
 */
import { StudioError } from "@/lib/comfy/errors";
import { requireApprovedBrief } from "@/lib/projects/research-files/persist";
import { dependentsOf, taskOrder, type TaskId } from "./tasks";
import { applyPlan, assemblePlan } from "./orchestrator-files/assemble";
import { estimatePlan } from "./orchestrator-files/budget";
import { RUN_SCHEMA, type Attempt, type PlanEstimate, type RunDeps, type TaskRun, type TaskState } from "./orchestrator-files/contract";
import { planContext } from "./orchestrator-files/context";
import { runTask } from "./orchestrator-files/execute";
import { withRunLock } from "./orchestrator-files/lock";
import { readRun } from "./orchestrator-files/persist";
import { taskStates } from "./orchestrator-files/state";

export { RUN_SCHEMA, type Attempt, type PlanEstimate, type RunDeps, type TaskRun, type TaskState };
export { planContext, readRun, taskStates, runTask, estimatePlan, assemblePlan, applyPlan };

/** The tasks a repair of `id` will make stale (for the owner, before re-running it). */
export const affectedBy = (id: TaskId): TaskId[] => dependentsOf(id);

/** Run every task that is not fresh, in order; stops at the first failure. Refused up front when it could exceed the maximum. */
export async function runPlan(projectId: string, deps: RunDeps = {}): Promise<{ ran: TaskRun[]; states: TaskState[] }> {
  return withRunLock(projectId, () => runPlanBody(projectId, deps));
}

async function runPlanBody(projectId: string, deps: RunDeps): Promise<{ ran: TaskRun[]; states: TaskState[] }> {
  await requireApprovedBrief(projectId);
  const est = await estimatePlan(projectId);
  if (est.spentUsd + est.outstandingUsd + est.worstUsd > est.maxUsd + 1e-9) {
    throw new StudioError("validation", `Running ${est.tasks.map((t) => t.id).join(", ")} once each could cost up to $${est.worstUsd.toFixed(2)}; retries are not included in that figure. With $${(est.spentUsd + est.outstandingUsd).toFixed(2)} already spent or reserved, that one-attempt estimate could pass the $${est.maxUsd.toFixed(2)} maximum for this video. Nothing was called.`);
  }
  const ran: TaskRun[] = [];
  for (const id of taskOrder()) {
    const s = (await taskStates(projectId)).find((x) => x.id === id)!;
    if (s.state === "fresh") continue;
    const r = await runTask(projectId, id, deps);
    ran.push(r);
    if (r.status !== "ok") break;
  }
  return { ran, states: await taskStates(projectId) };
}
