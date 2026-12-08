"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Chip, type Tone } from "@/components/ui";

type Layer = { layer: string; model: string; role: string; priced: boolean; state: "verified" | "missing" | "unchecked" | "disabled"; checkedAt: string | null; why: string };
type Task = {
  id: string; layer: string; model: string; state: "fresh" | "stale" | "missing" | "failed" | "waiting"; why: string; gist: string | null; affects: string[];
  run: { at: string; model: string; status: string; attempts: number; costUsd: number | null; problems: string[] } | null;
};
type View = {
  layers: Layer[];
  tasks: Task[];
  review: { scores: Record<string, number>; criticalFailures: string[]; fixes: Array<{ task: string; fix: string }> } | null;
  estimate: { tasks: Array<{ id: string; worstUsd: number }>; worstUsd: number; worstWithRetriesUsd: number; spentUsd: number; outstandingUsd: number; targetUsd: number; maxUsd: number };
  usage: { calls: number; failed: number; retries: number; unknownUsd: number; usageMissing: number; byModel: Record<string, { calls: number; usd: number }>; tokens: { input: number; cachedInput: number; output: number; reasoning: number }; latencyMs: { total: number; max: number } };
  result?: { ok: boolean; doc: { errors: string[]; warnings: string[] }; summary: { shots: { added: string[]; updated: string[]; keptNotInPaste: string[] }; scriptApprovalReset: boolean } | null; projectWarnings: string[] };
  error?: string;
};

const LAYER_TONE: Record<Layer["state"], Tone> = { verified: "ok", missing: "bad", unchecked: "warn", disabled: "muted" };
const TASK_TONE: Record<Task["state"], Tone> = { fresh: "ok", stale: "warn", missing: "muted", failed: "bad", waiting: "muted" };
const usd = (n: number | null) => (n === null ? "cost pending" : `$${n.toFixed(n < 0.01 ? 4 : 2)}`);

/**
 * Mode B: the plan written in separate tasks (concept, story, scenes, shots, review), each on its
 * layer's verified model, then applied through the same preview / apply path as a Director paste.
 */
export function IntelligencePanel({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [v, setV] = useState<View | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [previewed, setPreviewed] = useState(false);
  const endpoint = `/api/projects/${projectId}/intelligence`;

  const read = useCallback(() => fetch(endpoint).then(async (r) => ({ ok: r.ok, j: (await r.json()) as View })), [endpoint]);
  const show = useCallback(({ ok, j }: { ok: boolean; j: View }) => (ok ? setV(j) : setErr(j.error ?? "Could not read the plan state.")), []);
  const load = useCallback(async () => show(await read()), [read, show]);
  useEffect(() => { read().then(show).catch(() => setErr("Could not read the plan state.")); }, [read, show]);

  async function post(label: string, url: string, body?: unknown) {
    setBusy(label);
    setErr(null);
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const j = (await r.json()) as View;
      if (!r.ok) { setErr(j.error ?? "Request failed."); return null; }
      return j;
    } finally {
      setBusy(null);
    }
  }
  async function checkModels() {
    if (await post("check", "/api/intelligence/models")) await load();
  }
  async function run(task?: string) {
    const what = task ? `Re-run ${task}${v?.tasks.find((t) => t.id === task)?.affects.length ? ` (then ${v.tasks.find((t) => t.id === task)!.affects.join(", ")} will need re-running)` : ""}` : `Run ${v!.estimate.tasks.map((t) => t.id).join(", ")}`;
    if (!window.confirm(`${what}? These are paid OpenAI calls, budget-guarded per video (worst case for everything left: $${v!.estimate.worstUsd.toFixed(2)}).`)) return;
    const j = await post(task ?? "run", endpoint, { action: "run", task, paid: true });
    if (j) { setV(j); setPreviewed(false); }
    else await load();
  }
  async function apply(dryRun: boolean) {
    const j = await post(dryRun ? "preview" : "apply", endpoint, { action: "apply", dryRun });
    if (!j) return;
    setV(j);
    setPreviewed(dryRun && Boolean(j.result?.ok));
    if (!dryRun && j.result?.ok) router.refresh();
  }

  if (!v) return <p className="text-xs text-zinc-500">{err ?? "Reading the plan state…"}</p>;
  const ready = v.layers.every((l) => l.state === "verified");
  const left = v.estimate.tasks.length;
  const canApply = ["concept", "story", "scenes", "shots"].every((id) => v.tasks.find((t) => t.id === id)?.state === "fresh");
  const s = v.result?.summary;
  return (
    <div className="space-y-3 text-xs">
      <p className="text-zinc-500">The plan in separate steps, each on its own model: Sol writes the concept and story, Terra the scenes and shots, Luna reviews. Re-running one step only makes the steps after it stale. The single-pass Director above stays as it is (benchmark arm A1).</p>
      <ul className="space-y-1">
        {v.layers.map((l) => (
          <li key={l.layer} className="flex flex-wrap items-center gap-2">
            <Chip tone={LAYER_TONE[l.state]}>{l.layer} · {l.model}</Chip>
            <span className="text-zinc-500">{l.role}. {l.why}</span>
          </li>
        ))}
      </ul>
      {v.layers.some((l) => l.state === "unchecked" || l.state === "missing") ? <button disabled={busy !== null} onClick={checkModels} className="btn-secondary">{busy === "check" ? "Checking…" : "Check models (free model-list call)"}</button> : null}
      <ol className="space-y-1.5">
        {v.tasks.map((t) => (
          <li key={t.id} className="rounded-lg border border-ink-700 bg-ink-950/60 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-zinc-200">{t.id}</span>
              <Chip tone={TASK_TONE[t.state]}>{t.state}</Chip>
              <span className="text-zinc-500">{t.model}</span>
              {t.run ? <span className="text-zinc-500">· {usd(t.run.costUsd)}{t.run.attempts > 1 ? ` · ${t.run.attempts} attempts` : ""}</span> : null}
              {ready && t.run && (t.state === "fresh" || t.state === "failed" || t.state === "stale") ? <button disabled={busy !== null} onClick={() => run(t.id)} className="ml-auto text-zinc-400 underline-offset-2 hover:underline">{busy === t.id ? "Running…" : "Re-run"}</button> : null}
            </div>
            <p className="mt-0.5 text-zinc-500">{t.gist ? <span className="text-zinc-300">{t.gist}. </span> : null}{t.why}</p>
            {t.run?.problems.length ? <ul className="mt-1 list-disc pl-5 text-red-400">{t.run.problems.map((p) => <li key={p}>{p}</li>)}</ul> : null}
          </li>
        ))}
      </ol>
      <p className="text-zinc-500">
        This video: {usd(v.estimate.spentUsd)} spent{v.estimate.outstandingUsd ? `, ${usd(v.estimate.outstandingUsd)} in flight` : ""} · target ${v.estimate.targetUsd.toFixed(2)}, maximum ${v.estimate.maxUsd.toFixed(2)}.
        {left ? ` Left to run: worst case $${v.estimate.worstUsd.toFixed(2)} (up to $${v.estimate.worstWithRetriesUsd.toFixed(2)} if every step retries).` : " Every step is fresh."}
      </p>
      {v.usage.calls ? (
        <details className="text-zinc-500">
          <summary className="cursor-pointer">AI usage for this video: {v.usage.calls} calls{v.usage.retries ? `, ${v.usage.retries} retries` : ""}{v.usage.failed ? `, ${v.usage.failed} failed` : ""}</summary>
          <p className="mt-1">By model: {Object.entries(v.usage.byModel).map(([m, b]) => `${m} ${b.calls} × ${usd(b.usd)}`).join(" · ")}</p>
          <p>Tokens: {v.usage.tokens.input.toLocaleString()} in ({v.usage.tokens.cachedInput.toLocaleString()} of them cached) · {v.usage.tokens.output.toLocaleString()} out ({v.usage.tokens.reasoning.toLocaleString()} of them reasoning) · slowest call {(v.usage.latencyMs.max / 1000).toFixed(1)} s</p>
          {v.usage.usageMissing ? <p className="text-amber-300">{v.usage.usageMissing} calls reported no usage; they are charged at their reserved worst case ({usd(v.usage.unknownUsd)}), never at zero.</p> : null}
        </details>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {left ? <button disabled={!ready || busy !== null} onClick={() => run()} className="btn-primary">{busy === "run" ? "Running…" : `Run ${left === v.tasks.length ? "all steps" : "what is stale"} (paid)`}</button> : null}
        <button disabled={!canApply || busy !== null} onClick={() => apply(true)} className="btn-secondary">{busy === "preview" ? "…" : "1 · Preview plan"}</button>
        <button disabled={!canApply || !previewed || busy !== null} onClick={() => apply(false)} className="btn-ok">{busy === "apply" ? "…" : "2 · Apply to this project"}</button>
        {!ready ? <span className="text-zinc-500">Runs unlock once every layer&apos;s model is verified.</span> : null}
      </div>
      {v.review ? (
        <div className="rounded-lg border border-ink-700 bg-ink-950 p-3">
          {v.review.criticalFailures.length ? <ul className="list-disc pl-5 text-red-400">{v.review.criticalFailures.map((c) => <li key={c}>{c}</li>)}</ul> : <p className="text-zinc-500">No review findings.</p>}
          <p className="mt-1 text-zinc-300">Scores (advice, approves nothing): {Object.entries(v.review.scores).map(([k, x]) => `${k} ${x}`).join(" · ")}</p>
          {v.review.fixes.length ? <ul className="mt-1 list-disc pl-5 text-zinc-400">{v.review.fixes.map((f) => <li key={`${f.task}-${f.fix}`}><b className="text-zinc-300">{f.task}:</b> {f.fix}</li>)}</ul> : null}
        </div>
      ) : null}
      {v.result ? (
        <div className="space-y-1 rounded-lg border border-ink-700 bg-ink-950 p-3">
          {s ? <p className="text-zinc-300">{v.result.ok ? (previewed ? "Preview: " : "Applied: ") : ""}{s.shots.added.length} added, {s.shots.updated.length} updated{s.shots.keptNotInPaste.length ? `, kept (not in the plan): ${s.shots.keptNotInPaste.join(", ")}` : ""}{s.scriptApprovalReset ? " · script approval resets (lines changed)" : ""}</p> : null}
          {v.result.doc.errors.length ? <ul className="list-disc pl-5 text-red-400">{v.result.doc.errors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
          {v.result.doc.warnings.length ? <ul className="list-disc pl-5 text-amber-400">{v.result.doc.warnings.map((e) => <li key={e}>{e}</li>)}</ul> : null}
          {v.result.projectWarnings.length ? <ul className="list-disc pl-5 text-zinc-400">{v.result.projectWarnings.map((e) => <li key={e}>{e}</li>)}</ul> : null}
        </div>
      ) : null}
      {err ? <p className="text-red-400">{err}</p> : null}
    </div>
  );
}
