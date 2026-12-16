/**
 * AI usage ledger and budget guard: every paid AI call goes through
 * `guardedCall` (estimate, reserve, reconcile). The ledger is an append-only
 * JSONL file, so spending survives retries and restarts:
 *  - project calls: <project>/ai-ledger.jsonl, capped per video (DEFAULT_BUDGET);
 *  - calls with no project yet (brand fill, idea topics, a standalone Director
 *    draft): _library/ai-ledger/studio.jsonl, recorded the same way and capped per call.
 *
 * Conservative rules: a model without a known price is refused; a reservation
 * that never settles (crash, interrupted run) stays counted at its worst case;
 * a call that fails after reaching the provider, or returns no usage, is charged
 * its full reservation. Only a provider's own 4xx rejection settles at zero.
 */
import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { StudioError } from "@/lib/comfy/errors";
import { managedLibraryRoot } from "@/lib/storage/roots";
import { projectFile } from "@/lib/projects/store";
import { costOf, priceOf, worstCase, type Provider, type Usage } from "./pricing";

/** Per completed video (one project): warn past the target, refuse past the maximum. */
export const DEFAULT_BUDGET = { targetUsd: 0.5, maxUsd: 1.0 } as const;

/** Master Brief work is recorded on the project ledger and does not consume the video allowance. */
export function isMasterBriefTask(task: string): boolean {
  return task === "briefSynth" || task.startsWith("research-") || task.startsWith("brief-");
}

/** Production spend excludes Master Brief tasks. The ledger total itself is unchanged. */
export function productionSpentUsd(byTask: Record<string, { usd: number }>, spentUsd: number): number {
  const researchUsd = Object.entries(byTask).reduce((sum, [task, row]) => sum + (isMasterBriefTask(task) ? row.usd : 0), 0);
  return Math.max(0, spentUsd - researchUsd);
}

export type Scope = { projectId: string } | { studio: string };

type Reserve = {
  kind: "reserve";
  id: string;
  at: string;
  task: string;
  provider: Provider;
  model: string;
  inputTokensEst: number;
  maxOutputTokens: number;
  reservedUsd: number;
  /** 1 for the first try of a task run, 2+ for its retries (absent on older entries). */
  attempt?: number;
  /** The intelligence task run this call belongs to (absent on older entries and one-off calls). */
  runId?: string;
};
type Settle = {
  kind: "settle";
  id: string;
  at: string;
  ok: boolean;
  usage: Usage | null;
  /** Charged amount: exact from usage, else the reservation (costKnown false). */
  chargedUsd: number;
  costKnown: boolean;
  latencyMs: number;
  error?: string;
};
export type LedgerEntry = Reserve | Settle;

export type LedgerTotals = {
  /** Settled charges (exact or conservative). */
  spentUsd: number;
  /** Reservations with no settle line: in flight, or interrupted (kept counted). */
  outstandingUsd: number;
  /** Part of spentUsd charged at the reservation because the real cost is unknown. */
  unknownUsd: number;
  calls: number;
  failed: number;
  byTask: Record<string, { calls: number; usd: number }>;
  byModel: Record<string, { calls: number; usd: number }>;
  /**
   * Reported tokens of settled calls with usage. `output` already includes `reasoning` (both
   * providers bill reasoning as output), so reasoning is an "of which" figure, never added again;
   * `cachedInput` is likewise part of `input`. Calls without usage add nothing here (see unknownUsd).
   */
  tokens: { input: number; cachedInput: number; output: number; reasoning: number };
  /** Calls whose usage was not reported. */
  usageMissing: number;
  /** Retries: calls made as attempt 2 or later of a task run. */
  retries: number;
  /** Sum and maximum of settled call latency. */
  latencyMs: { total: number; max: number };
  targetUsd: number;
  maxUsd: number;
  overTarget: boolean;
};

export function ledgerPath(scope: Scope): string {
  return "projectId" in scope ? projectFile(scope.projectId, "ai-ledger.jsonl") : path.join(managedLibraryRoot(), "ai-ledger", "studio.jsonl");
}

export async function readLedger(scope: Scope): Promise<LedgerEntry[]> {
  const raw = await readFile(ledgerPath(scope), "utf8").catch(() => "");
  return raw.split(/\r?\n/).filter(Boolean).flatMap((l) => {
    try {
      return [JSON.parse(l) as LedgerEntry];
    } catch {
      return [];
    }
  });
}

export function totals(entries: LedgerEntry[]): LedgerTotals {
  const settled = new Map(entries.filter((e): e is Settle => e.kind === "settle").map((e) => [e.id, e]));
  const t: LedgerTotals = { spentUsd: 0, outstandingUsd: 0, unknownUsd: 0, calls: 0, failed: 0, byTask: {}, byModel: {}, tokens: { input: 0, cachedInput: 0, output: 0, reasoning: 0 }, usageMissing: 0, retries: 0, latencyMs: { total: 0, max: 0 }, targetUsd: DEFAULT_BUDGET.targetUsd, maxUsd: DEFAULT_BUDGET.maxUsd, overTarget: false };
  for (const r of entries) {
    if (r.kind !== "reserve") continue;
    const s = settled.get(r.id);
    const usd = s ? s.chargedUsd : r.reservedUsd;
    t.calls++;
    if ((r.attempt ?? 1) > 1) t.retries++;
    if (s) {
      t.spentUsd += usd;
      if (!s.costKnown) t.unknownUsd += usd;
      if (!s.ok) t.failed++;
      t.latencyMs.total += s.latencyMs;
      t.latencyMs.max = Math.max(t.latencyMs.max, s.latencyMs);
      if (s.usage) {
        t.tokens.input += s.usage.inputTokens;
        t.tokens.cachedInput += s.usage.cachedInputTokens;
        t.tokens.output += s.usage.outputTokens;
        t.tokens.reasoning += s.usage.reasoningTokens;
      } else if (!s.costKnown) t.usageMissing++;
    } else t.outstandingUsd += usd;
    for (const [map, key] of [[t.byTask, r.task], [t.byModel, `${r.provider}:${r.model}`]] as const) {
      const b = (map[key] ??= { calls: 0, usd: 0 });
      b.calls++;
      b.usd += usd;
    }
  }
  t.overTarget = t.spentUsd + t.outstandingUsd > t.targetUsd;
  return t;
}

export async function ledgerTotals(scope: Scope): Promise<LedgerTotals> {
  return totals(await readLedger(scope));
}

async function append(scope: Scope, e: LedgerEntry): Promise<void> {
  const file = ledgerPath(scope);
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, `${JSON.stringify(e)}\n`, "utf8");
}

// One queue per ledger file so a budget check and its reservation are atomic within the process.
const queues = new Map<string, Promise<unknown>>();
function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) ?? Promise.resolve()).then(fn, fn);
  queues.set(key, next.catch(() => undefined));
  return next;
}

export type CallRequest = { scope: Scope; task: string; provider: Provider; model: string; inputTokens: number; maxOutputTokens: number; attempt?: number; runId?: string };
export type CallResult<T> = { value: T; usage: Usage | null };

/** Thrown by a provider call when the provider itself rejected the request with a 4xx (not billed). */
export class ProviderRejected extends Error {
  readonly notBilled = true;
}

/** Reserve the worst case, run the call, then record what it really cost. */
export async function guardedCall<T>(req: CallRequest, run: () => Promise<CallResult<T>>): Promise<T> {
  const price = priceOf(req.provider, req.model);
  if (!price) throw new StudioError("validation", `No known price for ${req.provider} model "${req.model}", so the budget guard will not call it. Add the verified price to src/lib/cost/pricing.ts.`);
  const reservedUsd = worstCase(price, req.inputTokens, req.maxOutputTokens);
  const id = randomUUID();
  const key = ledgerPath(req.scope);
  const recordsCostOnly = isMasterBriefTask(req.task);
  await serial(key, async () => {
    if (!recordsCostOnly && reservedUsd > DEFAULT_BUDGET.maxUsd) throw new StudioError("validation", `This ${req.task} call could cost up to $${reservedUsd.toFixed(2)}, over the $${DEFAULT_BUDGET.maxUsd.toFixed(2)} limit.`);
    if (!recordsCostOnly && "projectId" in req.scope) {
      const t = await ledgerTotals(req.scope);
      const committed = productionSpentUsd(t.byTask, t.spentUsd) + t.outstandingUsd;
      if (committed + reservedUsd > DEFAULT_BUDGET.maxUsd + 1e-9) {
        throw new StudioError("validation", `AI budget for this video: $${committed.toFixed(2)} spent or reserved of $${DEFAULT_BUDGET.maxUsd.toFixed(2)}; the next ${req.task} call could cost up to $${reservedUsd.toFixed(2)}. Stopped before calling.`);
      }
    }
    await append(req.scope, { kind: "reserve", id, at: new Date().toISOString(), task: req.task, provider: req.provider, model: req.model, inputTokensEst: req.inputTokens, maxOutputTokens: req.maxOutputTokens, reservedUsd, ...(req.attempt ? { attempt: req.attempt } : {}), ...(req.runId ? { runId: req.runId } : {}) });
  });
  const started = Date.now();
  try {
    const out = await run();
    const costKnown = out.usage !== null;
    await append(req.scope, { kind: "settle", id, at: new Date().toISOString(), ok: true, usage: out.usage, chargedUsd: out.usage ? costOf(price, out.usage) : reservedUsd, costKnown, latencyMs: Date.now() - started });
    return out.value;
  } catch (e) {
    const notBilled = (e as { notBilled?: boolean }).notBilled === true;
    await append(req.scope, { kind: "settle", id, at: new Date().toISOString(), ok: false, usage: null, chargedUsd: notBilled ? 0 : reservedUsd, costKnown: notBilled, latencyMs: Date.now() - started, error: String((e as Error).message ?? e).slice(0, 300) });
    throw e;
  }
}
