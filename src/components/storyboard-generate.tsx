"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type Item = { shotId: string; status: "queued" | "running" | "done" | "failed" | "cancelled"; error?: string; startedAt?: string; finishedAt?: string };
type Job = { projectId: string; startedAt: string; finishedAt: string | null; cancel: boolean; items: Item[] };
type Plan = { generate: string[]; skipped: { shotId: string; why: string }[] };
export type GenShot = { id: string; order: number; label: string; canGenerate: boolean; approved: boolean };

const COLORS: Record<Item["status"], string> = { queued: "text-zinc-400", running: "text-sky-300", done: "text-emerald-400", failed: "text-red-400", cancelled: "text-zinc-500" };

/** Generate storyboard: one sequential GPU queue; each finished image appears in the storyboard as it lands. */
export function StoryboardGenerate({ endpoint, shots }: { endpoint: string; shots: GenShot[] }) {
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const finished = useRef(-1);

  const poll = useCallback(async () => {
    const r = await fetch(endpoint, { cache: "no-store" });
    const j = (await r.json().catch(() => ({}))) as { job?: Job | null; plan?: Plan; error?: string };
    if (!r.ok) { setErr(j.error ?? "Status failed."); return null; }
    setJob(j.job ?? null);
    if (j.plan) setPlan(j.plan);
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
      if (!stop) t = setTimeout(tick, j && !j.finishedAt ? 3000 : 15000);
    };
    void tick();
    return () => { stop = true; clearTimeout(t); };
  }, [poll]);

  async function start(shotIds?: string[]) {
    setBusy(true);
    setErr(null);
    const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(shotIds ? { shotIds } : {}) });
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
  const missing = plan?.generate.length ?? 0;
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const done = job?.items.filter((i) => i.status === "done").length ?? 0;

  return (
    <div className="space-y-2 rounded-lg border border-ink-700 bg-ink-900 p-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={busy || running || missing === 0} onClick={() => start()} className="rounded border border-emerald-500 px-3 py-1 text-sm text-emerald-400 disabled:opacity-40">Generate storyboard{plan ? ` (${missing} missing)` : ""}</button>
        <button disabled={busy || running || sel.size === 0} onClick={() => start([...sel])} className="rounded border border-brass-500 px-3 py-1 text-brass-400 disabled:opacity-40">Generate selected ({sel.size})</button>
        {running ? <button onClick={cancel} className="rounded border border-red-500 px-3 py-1 text-red-400">Stop after current</button> : null}
        <span className="text-zinc-500">Local ComfyUI on the RTX, one shot at a time. Each image adds a new version; older versions stay; approved images are never replaced; graphics are not generated here.</span>
      </div>
      {err ? <p className="text-red-400">{err}</p> : null}
      <details>
        <summary className="cursor-pointer text-brass-400">Select shots to regenerate</summary>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {shots.map((s) => (
            <label key={s.id} className={s.canGenerate && !s.approved ? "text-zinc-300" : "text-zinc-600"}>
              <input type="checkbox" disabled={!s.canGenerate || s.approved || running} checked={sel.has(s.id)} onChange={() => toggle(s.id)} /> {s.order}. {s.label}{s.approved ? " (approved)" : !s.canGenerate ? " (graphic)" : ""}
            </label>
          ))}
        </div>
      </details>
      {job ? (
        <div>
          <p className="text-zinc-300">{running ? `Generating: ${done}/${job.items.length} done` : `Last run: ${done}/${job.items.length} done${job.finishedAt ? ` · finished ${new Date(job.finishedAt).toLocaleTimeString()}` : ""}`}</p>
          <ol className="flex flex-wrap gap-x-3">
            {job.items.map((i) => <li key={i.shotId} className={COLORS[i.status]} title={i.error ?? ""}>{i.shotId}: {i.status}{i.status === "failed" && i.error ? ` (${i.error.slice(0, 120)})` : ""}</li>)}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
