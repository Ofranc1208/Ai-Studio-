/**
 * One Mode B model call. Retries only when the reply fails schema or task validation.
 * Must not: decide the plan order, estimate the budget, or assemble the Director document.
 */
import { randomUUID } from "node:crypto";
import { StudioError } from "@/lib/comfy/errors";
import type { Usage } from "@/lib/cost/pricing";
import { openAiStructured } from "@/lib/cost/providers";
import type { Scope } from "@/lib/cost/ledger";
import { requireApprovedBrief } from "@/lib/projects/research-files/persist";
import { readProject } from "@/lib/projects/store";
import { modelForLayer } from "../models";
import { outputJsonSchema, TASKS, type Outputs, type PlanContext, type TaskId } from "../tasks";
import { RUN_SCHEMA, sha, type Attempt, type RunDeps, type TaskRun } from "./contract";
import { planContext } from "./context";
import { readRun, runCost, saveRun } from "./persist";
import { withRunLock } from "./lock";
import { prepare, taskStates } from "./state";

/**
 * Run one task (also the single-task repair): its dependencies must be fresh. Retries only on an
 * invalid reply (schema or validation problems), with the problems fed back; a provider or budget
 * refusal stops the run. Each attempt is a separately charged call.
 */
export async function runTask(projectId: string, id: TaskId, deps: RunDeps = {}): Promise<TaskRun> {
  return withRunLock(projectId, () => runTaskBody(projectId, id, deps));
}

async function runTaskBody(projectId: string, id: TaskId, deps: RunDeps): Promise<TaskRun> {
  await requireApprovedBrief(projectId);
  const states = await taskStates(projectId);
  const t = TASKS[id];
  const blocking = t.deps.filter((d) => states.find((s) => s.id === d)!.state !== "fresh");
  if (blocking.length) throw new StudioError("validation", `Run ${blocking.join(", ")} first: ${id} reads ${blocking.length > 1 ? "their" : "its"} output.`);
  const model = await modelForLayer(t.layer);
  const p = await readProject(projectId);
  const ctx = await planContext(p);
  const runs: Partial<Record<TaskId, TaskRun>> = {};
  for (const d of t.deps) runs[d] = (await readRun(projectId, d))!;
  const prep = prepare(id, ctx, runs);
  const up = Object.fromEntries(t.deps.map((d) => [d, runs[d]!.output])) as Partial<Outputs>;
  const instructions = [t.instructions, t.rules ? ctx.rules : "", `# Knowledge\n${prep.cards.text}`].filter(Boolean).join("\n\n");
  const text = JSON.stringify(prep.input);
  const runId = randomUUID();
  const scope: Scope = { projectId };
  const attempts: Attempt[] = [];
  let output: unknown = null;
  let problems: string[] = [];
  for (let attempt = 1; attempt <= 1 + t.retries; attempt++) {
    const feedback = problems.length ? `\n\nYour previous reply had these problems; fix them and reply again in full:\n- ${problems.join("\n- ")}` : "";
    let reply: { json: unknown; usage: Usage | null };
    try {
      reply = await openAiStructured({ scope, task: `intelligence:${id}`, model, instructions, text: text + feedback, schema: outputJsonSchema(id), name: id, maxOutputTokens: t.maxOutputTokens, effort: t.effort, attempt, runId }, deps.doFetch);
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      attempts.push({ attempt, ok: false, problems: [], error, usage: null });
      problems = [error];
      output = null;
      break;
    }
    const parsed = t.output.safeParse(reply.json);
    problems = parsed.success ? (t.validate as (o: unknown, c: PlanContext, u: Partial<Outputs>) => string[])(parsed.data, ctx, up) : parsed.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`);
    attempts.push({ attempt, ok: problems.length === 0, problems, error: null, usage: reply.usage });
    output = parsed.success ? parsed.data : null;
    if (!problems.length) break;
  }
  const ok = attempts.at(-1)?.ok === true;
  const run: TaskRun = {
    schema: RUN_SCHEMA, runId, taskId: id, version: t.version, layer: t.layer, model, at: deps.at ?? new Date().toISOString(),
    inputHash: prep.inputHash, upstream: prep.upstream, knowledge: prep.cards.manifest,
    status: ok ? "ok" : "failed", output: ok ? output : null, outputHash: ok ? sha(output) : null, problems: ok ? [] : problems, attempts,
    costUsd: await runCost(scope, runId),
  };
  await saveRun(projectId, run);
  return run;
}
