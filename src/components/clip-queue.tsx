"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { audioChip, Chip, clipChip, imageChip, TECHNIQUE_LABEL } from "@/components/ui";
import type { ShotStatus } from "@/lib/projects/progress";

type Item = { shotId: string; status: "queued" | "running" | "done" | "failed" | "cancelled"; error?: string; startedAt?: string; finishedAt?: string };
type Job = { experimental: boolean; startedAt: string; finishedAt: string | null; items: Item[] };
type Plan = { generate: string[]; skipped: { shotId: string; why: string }[] };
export type MotionRow = ShotStatus & { line: string; video: string | null; takeLabel: string | null };

const secs = (a?: string, b?: string) => (a ? Math.round(((b ? Date.parse(b) : Date.now()) - Date.parse(a)) / 1000) : 0);
const STATUS_TONE = { queued: "muted", running: "info", done: "ok", failed: "bad", cancelled: "muted" } as const;

/** Production queue: talking clips and B-roll motion for approved shots, one at a time on the GPU. */
export function ClipQueue({ projectId, rows }: { projectId: string; rows: MotionRow[] }) {
  const endpoint = `/api/projects/${projectId}/clips`;
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [expPlan, setExpPlan] = useState<Plan | null>(null);
  const [experimental, setExperimental] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, setNow] = useState(0);
  const finished = useRef(-1);

  const poll = useCallback(async () => {
    const r = await fetch(endpoint, { cache: "no-store" });
    const j = (await r.json().catch(() => ({}))) as { job?: Job | null; plan?: Plan; experimentalPlan?: Plan; error?: string };
    if (!r.ok) { setErr(j.error ?? "Status failed."); return null; }
    setJob(j.job ?? null);
    if (j.plan) setPlan(j.plan);
    if (j.experimentalPlan) setExpPlan(j.experimentalPlan);
    const n = j.job ? j.job.items.filter((i) => i.status === "done" || i.status === "failed").length : 0;
    if (finished.current !== -1 && n !== finished.current) router.refresh();
    finished.current = n;
    return j.job ?? null;
  }, [endpoint, router]);

  useEffect(() => {
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const j = await poll().catch(() => null);
      setNow(Date.now());
      if (!stop) t = setTimeout(tick, j && !j.finishedAt ? 3000 : 15000);
    };
    void tick();
    return () => { stop = true; clearTimeout(t); };
  }, [poll]);

  async function start(shotIds?: string[]) {
    setBusy(true);
    setErr(null);
    const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ shotIds, experimental }) });
    const j = (await r.json().catch(() => ({}))) as { job?: Job; error?: string };
    setBusy(false);
    if (!r.ok) setErr(j.error ?? "Could not start.");
    else { setJob(j.job ?? null); finished.current = 0; setSel(new Set()); }
  }
  async function cancel() {
    await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cancel: true }) });
    void poll();
  }

  const running = Boolean(job && !job.finishedAt);
  const active = experimental ? expPlan : plan;
  const why = new Map((plan?.skipped ?? []).map((x) => [x.shotId, x.why]));
  const live = new Map((job?.items ?? []).map((i) => [i.shotId, i]));
  const eligible = (r: MotionRow) => r.clip !== "approved" && r.image !== "missing" && (experimental || (r.image === "approved" && (r.technique !== "talking" || r.audio === "approved")));
  const toggle = (id: string) => setSel((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="space-y-4">
      <div className="panel space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={busy || running || !active?.generate.length} onClick={() => start()} className="btn-primary">▶ Generate {experimental ? "test" : "approved"} clips{active ? ` · ${active.generate.length}` : ""}</button>
          <button disabled={busy || running || sel.size === 0} onClick={() => start([...sel])} className="btn-secondary">Generate selected ({sel.size})</button>
          {running ? <button onClick={cancel} className="btn-danger">Stop after current</button> : null}
          <label className="ml-auto flex cursor-pointer items-center gap-2 rounded-lg border border-ink-600 px-3 py-1.5 text-xs text-zinc-300">
            <input type="checkbox" className="accent-sky-400" checked={experimental} onChange={(e) => { setExperimental(e.target.checked); setSel(new Set()); }} disabled={running} />
            Experimental test clips <span className="text-zinc-500">(unapproved inputs; preview renders only, never approvable)</span>
          </label>
        </div>
        <p className="text-xs text-zinc-500">Talking clips use the proven LTX-2.5 A2V recipe (benchmark B1, seed 42); B-roll uses each shot&apos;s motion recipe. One clip at a time; a talking clip takes about 1–10 minutes.</p>
        {err ? <p className="text-xs text-red-300">{err}</p> : null}
      </div>

      <div className="panel p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-100">Queue</h3>
          {job ? <span className="text-xs text-zinc-500">{job.experimental ? "experimental run" : "approved run"} · started {new Date(job.startedAt).toLocaleTimeString("en-US", { timeZone: "America/New_York" })} ET{job.finishedAt ? " · finished" : ""}</span> : null}
        </div>
        {job ? (
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {job.items.map((i, n) => (
              <li key={i.shotId} className={`rounded-xl border px-3 py-2 text-xs ${i.status === "running" ? "border-sky-500/50 bg-sky-500/5" : "border-ink-700"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-zinc-200">{n + 1}. {i.shotId}</span>
                  <Chip tone={STATUS_TONE[i.status]}>{i.status === "running" ? <span className="h-2 w-2 animate-spin rounded-full border border-sky-300 border-t-transparent" /> : null}{i.status}</Chip>
                </div>
                <p className="mt-1 text-zinc-500">{i.startedAt ? `${secs(i.startedAt, i.finishedAt)}s` : "waiting"}{i.error ? <span className="block text-red-300">{i.error.slice(0, 140)}</span> : null}</p>
              </li>
            ))}
          </ol>
        ) : <p className="text-xs text-zinc-500">Nothing queued in this session.</p>}
      </div>

      <div className="space-y-2">
        {rows.map((r) => {
          const q = running ? live.get(r.id) : undefined;
          return (
            <div key={r.id} className="panel flex gap-4 p-3">
              <Link href={`/projects/${projectId}/shots/${r.id}`} className="w-16 shrink-0 overflow-hidden rounded-lg border border-ink-700">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.thumb ? <img src={r.thumb} alt="" loading="lazy" className="aspect-[9/16] w-full object-cover" /> : <div className="aspect-[9/16] bg-ink-800" />}
              </Link>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input type="checkbox" className="accent-brass-500" disabled={running || !eligible(r)} checked={sel.has(r.id)} onChange={() => toggle(r.id)} title={eligible(r) ? "Select" : why.get(r.id) ?? "Not eligible"} />
                  <Link href={`/projects/${projectId}/shots/${r.id}`} className="text-sm font-medium text-zinc-100">{String(r.order).padStart(2, "0")} · {r.id}</Link>
                  <Chip tone="brass">{TECHNIQUE_LABEL[r.technique]}</Chip>
                  <Chip>{r.durationS}s</Chip>
                  {q ? <Chip tone={STATUS_TONE[q.status]}>{q.status}</Chip> : null}
                </div>
                {r.line ? <p className="line-clamp-2 text-xs text-zinc-400">“{r.line}”</p> : null}
                <div className="flex flex-wrap gap-1">{imageChip(r.image)}{audioChip(r.audio)}{clipChip(r.clip)}{r.stale ? <Chip tone="bad">stale</Chip> : null}</div>
                {!r.ready && r.blockers.length ? <p className="text-[11px] text-amber-300/90">Blocking: {r.blockers.join(" · ")}</p> : <p className="text-[11px] text-emerald-300">Ready for the final edit</p>}
              </div>
              {r.video ? (
                <div className="w-28 shrink-0 space-y-1">
                  <video src={r.video} controls preload="metadata" playsInline className="aspect-[9/16] w-full rounded-lg border border-ink-700 bg-black object-cover" />
                  <p className="truncate text-[10px] text-zinc-500" title={r.takeLabel ?? ""}>{r.takeLabel}</p>
                </div>
              ) : <div className="grid w-28 shrink-0 place-items-center rounded-lg border border-dashed border-ink-600 text-[11px] text-zinc-600">no clip</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
