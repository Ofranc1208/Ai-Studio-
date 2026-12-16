/**
 * Freshness for Mode B. A task is fresh when its stored hash matches the input it would get now.
 * Must not: call a model or write a run.
 */
import { selectCards, type CardSelection } from "@/lib/knowledge/cards";
import { readProject } from "@/lib/projects/store";
import { LAYER_MODEL } from "../models";
import { TASKS, taskOrder, type Outputs, type PlanContext, type TaskId } from "../tasks";
import { sha, type TaskRun, type TaskState } from "./contract";
import { planContext } from "./context";
import { laterFailure, readRun } from "./persist";

export type Prepared = { input: Record<string, unknown>; inputHash: string; cards: CardSelection; upstream: Partial<Record<TaskId, string>> };

export function prepare(id: TaskId, ctx: PlanContext, runs: Partial<Record<TaskId, TaskRun>>): Prepared {
  const t = TASKS[id];
  const up: Partial<Outputs> = {};
  const upstream: Partial<Record<TaskId, string>> = {};
  for (const d of t.deps) {
    (up as Record<string, unknown>)[d] = runs[d]!.output;
    upstream[d] = runs[d]!.outputHash!;
  }
  const input = t.input(ctx, up);
  const cards = selectCards(t.layer, t.knowledge);
  const inputHash = sha({ task: id, version: t.version, model: LAYER_MODEL[t.layer], knowledge: cards.manifest, rules: t.rules ? ctx.rules : "", input });
  return { input, inputHash, cards, upstream };
}

/** Every task's state, in dependency order. Reads only. */
export async function taskStates(projectId: string): Promise<TaskState[]> {
  const p = await readProject(projectId);
  const ctx = await planContext(p);
  const runs: Partial<Record<TaskId, TaskRun>> = {};
  const fresh = new Set<TaskId>();
  const out: TaskState[] = [];
  for (const id of taskOrder()) {
    const t = TASKS[id];
    const run = await readRun(projectId, id);
    if (run) runs[id] = run;
    const base = { id, layer: t.layer, model: LAYER_MODEL[t.layer], run };
    const notReady = t.deps.filter((d) => !fresh.has(d));
    if (notReady.length) { out.push({ ...base, state: "waiting", why: `Waits for ${notReady.join(", ")}.` }); continue; }
    if (!run) { out.push({ ...base, state: "missing", why: "Not run yet." }); continue; }
    if (run.status === "failed") { out.push({ ...base, state: "failed", why: run.problems.join(" ") || "The last run failed." }); continue; }
    const now = prepare(id, ctx, runs);
    if (now.inputHash !== run.inputHash) {
      const changed = t.deps.filter((d) => run.upstream[d] !== runs[d]?.outputHash);
      out.push({ ...base, state: "stale", why: changed.length ? `${changed.join(", ")} changed since this ran.` : "The project facts, the task version, the model or its knowledge changed since this ran." });
      continue;
    }
    fresh.add(id);
    const kept = await laterFailure(projectId, id, run);
    out.push({ ...base, state: "fresh", why: `Ran ${run.at.slice(0, 16).replace("T", " ")} on ${run.model}.${kept}` });
  }
  return out;
}
