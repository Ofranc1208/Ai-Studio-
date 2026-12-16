/**
 * What a Mode B plan could cost before any call. The gate uses one attempt. The retry figure is reported and not reserved.
 * Must not: call a model or change the production-spend exclusion.
 */
import { StudioError } from "@/lib/comfy/errors";
import { DEFAULT_BUDGET, ledgerTotals, productionSpentUsd } from "@/lib/cost/ledger";
import { estimateTokens, priceOf, worstCase } from "@/lib/cost/pricing";
import { selectCards } from "@/lib/knowledge/cards";
import { readProject } from "@/lib/projects/store";
import { LAYER_MODEL } from "../models";
import { outputJsonSchema, TASKS, type Outputs } from "../tasks";
import type { PlanEstimate } from "./contract";
import { planContext } from "./context";
import { readRun } from "./persist";
import { taskStates } from "./state";

/** Upper bound of what running every task that is not fresh could cost, before calling anything. */
export async function estimatePlan(projectId: string): Promise<PlanEstimate> {
  const states = await taskStates(projectId);
  const p = await readProject(projectId);
  const ctx = await planContext(p);
  const tasks: PlanEstimate["tasks"] = [];
  for (const s of states.filter((x) => x.state !== "fresh")) {
    const t = TASKS[s.id];
    const price = priceOf("openai", LAYER_MODEL[t.layer]);
    if (!price) throw new StudioError("validation", `No known price for ${LAYER_MODEL[t.layer]}.`);
    const inputKnown = t.deps.every((d) => states.find((x) => x.id === d)!.state === "fresh");
    // an upstream that has not run yet: its output is bounded by its own output cap
    const upstreamTokens = inputKnown ? 0 : t.deps.reduce((a, d) => a + TASKS[d].maxOutputTokens, 0);
    const known = inputKnown ? estimateTokens(JSON.stringify(t.input(ctx, Object.fromEntries(await Promise.all(t.deps.map(async (d) => [d, (await readRun(projectId, d))?.output]))) as Partial<Outputs>))) : estimateTokens(JSON.stringify(ctx));
    const input = known + upstreamTokens + estimateTokens(t.instructions + (t.rules ? ctx.rules : "") + selectCards(t.layer, t.knowledge).text + JSON.stringify(outputJsonSchema(s.id)));
    const worstUsd = worstCase(price, input, t.maxOutputTokens);
    tasks.push({ id: s.id, model: LAYER_MODEL[t.layer], worstUsd, worstWithRetriesUsd: worstUsd * (1 + t.retries), inputKnown });
  }
  const totals = await ledgerTotals({ projectId });
  return { tasks, worstUsd: tasks.reduce((a, x) => a + x.worstUsd, 0), worstWithRetriesUsd: tasks.reduce((a, x) => a + x.worstWithRetriesUsd, 0), spentUsd: productionSpentUsd(totals.byTask, totals.spentUsd), outstandingUsd: totals.outstandingUsd, targetUsd: DEFAULT_BUDGET.targetUsd, maxUsd: DEFAULT_BUDGET.maxUsd };
}
