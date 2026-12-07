import { NextResponse } from "next/server";
import { z } from "zod";
import { ledgerTotals } from "@/lib/cost/ledger";
import { errorResponse } from "@/lib/http/responses";
import { layerStatus } from "@/lib/intelligence/models";
import { affectedBy, applyPlan, estimatePlan, runPlan, runTask, taskStates, type TaskState } from "@/lib/intelligence/orchestrator";
import { TASK_IDS, type Outputs } from "@/lib/intelligence/tasks";
import { readProject } from "@/lib/projects/store";

export const dynamic = "force-dynamic";
export const maxDuration = 900;

/** What a task produced, in a line (the full output stays in the run file). */
function gist(s: TaskState): string | null {
  const o = s.run?.status === "ok" ? s.run.output : null;
  if (!o) return null;
  if (s.id === "concept") { const c = o as Outputs["concept"]; return `${c.topic} · hook: ${c.hooks[c.chosenHook - 1]?.line ?? "?"}`; }
  if (s.id === "story") { const c = o as Outputs["story"]; return `${c.lines.length} lines, ${c.claims.length} claims`; }
  if (s.id === "scenes") return `${(o as Outputs["scenes"]).scenes.length} scenes`;
  if (s.id === "shots") return `${(o as Outputs["shots"]).shots.length} shots`;
  const r = o as Outputs["review"];
  return `${Object.values(r.scores).reduce((a, x) => a + x, 0)}/100 · ${r.criticalFailures.length} critical`;
}

async function view(id: string) {
  const states = await taskStates(id);
  const review = states.find((s) => s.id === "review");
  return {
    layers: await layerStatus(),
    tasks: states.map((s) => ({
      id: s.id, layer: s.layer, model: s.model, state: s.state, why: s.why, gist: gist(s), affects: affectedBy(s.id),
      run: s.run ? { at: s.run.at, model: s.run.model, status: s.run.status, attempts: s.run.attempts.length, costUsd: s.run.costUsd, problems: s.run.problems } : null,
    })),
    review: review?.state === "fresh" ? (review.run!.output as Outputs["review"]) : null,
    estimate: await estimatePlan(id),
    usage: await ledgerTotals({ projectId: id }),
  };
}

/** The modular plan (mode B): each task's state, the review, and the worst-case cost of what is left to run. Reads only. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const p = await readProject((await context.params).id);
    return NextResponse.json(await view(p.id));
  } catch (error) {
    return errorResponse(error);
  }
}

const Body = z.discriminatedUnion("action", [
  /** Paid: every call is budget-guarded; `paid: true` states the owner pressed the paid button. */
  z.object({ action: z.literal("run"), task: z.enum(TASK_IDS).optional(), paid: z.literal(true) }),
  z.object({ action: z.literal("apply"), dryRun: z.boolean() }),
]);

/** Run what is not fresh (or one task, as a repair), or preview / apply the plan through the Director path. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const p = await readProject((await context.params).id);
    const b = Body.parse(await request.json());
    if (b.action === "apply") return NextResponse.json({ result: await applyPlan(p.id, { dryRun: b.dryRun }), ...(await view(p.id)) });
    if (b.task) await runTask(p.id, b.task);
    else await runPlan(p.id);
    return NextResponse.json(await view(p.id));
  } catch (error) {
    return errorResponse(error);
  }
}
