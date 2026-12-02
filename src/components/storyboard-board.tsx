"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { audioChip, Chip, clipChip, imageChip, TECHNIQUE_LABEL } from "@/components/ui";
import type { ShotStatus } from "@/lib/projects/progress";

type Item = { shotId: string; status: "queued" | "running" | "done" | "failed" | "cancelled"; error?: string; startedAt?: string; finishedAt?: string };
type Job = { startedAt: string; finishedAt: string | null; items: Item[] };
type Plan = { generate: string[]; skipped: { shotId: string; why: string }[] };
export type BoardShot = ShotStatus & { line: string; onScreenText: string };

const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "missing", label: "Needs image", test: (s: BoardShot) => s.image === "missing" },
  { id: "draft", label: "To review", test: (s: BoardShot) => s.image === "draft" },
  { id: "approved", label: "Approved", test: (s: BoardShot) => s.image === "approved" },
  { id: "talking", label: "Talking", test: (s: BoardShot) => s.technique === "talking" },
  { id: "broll", label: "B-roll & stills", test: (s: BoardShot) => s.technique === "broll-i2v" || s.technique === "still-motion" },
  { id: "graphic", label: "Graphics", test: (s: BoardShot) => s.technique === "graphic" },
] as const;

/** Storyboard grid with status chips, selection and the sequential image queue; results appear as each shot lands. */
export function StoryboardBoard({ projectId, shots }: { projectId: string; shots: BoardShot[] }) {
  const endpoint = `/api/projects/${projectId}/storyboard`;
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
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
  const live = useMemo(() => new Map((running ? job!.items : []).map((i) => [i.shotId, i])), [job, running]);
  const selectable = (s: BoardShot) => s.canGenerateImage && s.image !== "approved";
  const toggle = (id: string) => setSel((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const visible = shots.filter(FILTERS.find((f) => f.id === filter)!.test);
  const done = job?.items.filter((i) => i.status === "done").length ?? 0;
  const failed = job?.items.filter((i) => i.status === "failed") ?? [];

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center gap-3 p-4">
        <button disabled={busy || running || missing === 0} onClick={() => start()} className="btn-primary">✦ Generate storyboard{plan ? ` · ${missing} missing` : ""}</button>
        <button disabled={busy || running || sel.size === 0} onClick={() => start([...sel])} className="btn-secondary">Regenerate selected ({sel.size})</button>
        {sel.size ? <button onClick={() => setSel(new Set())} className="btn-ghost">Clear</button> : <button disabled={running} onClick={() => setSel(new Set(visible.filter(selectable).map((s) => s.id)))} className="btn-ghost">Select all shown</button>}
        {running ? <button onClick={cancel} className="btn-danger">Stop after current</button> : null}
        <p className="ml-auto max-w-md text-xs text-zinc-500">One shot at a time on the local GPU. Each run adds a version; earlier versions stay; approved images and graphics are never regenerated here.</p>
        {job ? (
          <div className="w-full">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>{running ? `Generating ${done}/${job.items.length}…` : `Last run: ${done}/${job.items.length} done${failed.length ? ` · ${failed.length} failed` : ""}`}</span>
              {running ? <span className="text-sky-300">{job.items.find((i) => i.status === "running")?.shotId ?? ""}</span> : null}
            </div>
            <div className="mt-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-ink-800">
              {job.items.map((i) => <span key={i.shotId} title={`${i.shotId}: ${i.status}`} className={`flex-1 ${i.status === "done" ? "bg-emerald-400" : i.status === "running" ? "animate-pulse bg-sky-400" : i.status === "failed" ? "bg-red-400" : "bg-ink-600"}`} />)}
            </div>
            {failed.length ? <ul className="mt-1 text-xs text-red-300">{failed.map((f) => <li key={f.shotId}>{f.shotId}: {f.error?.slice(0, 160)}</li>)}</ul> : null}
          </div>
        ) : null}
        {err ? <p className="w-full text-xs text-red-300">{err}</p> : null}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const n = shots.filter(f.test).length;
          return <button key={f.id} onClick={() => setFilter(f.id)} className={`rounded-full border px-3 py-1 text-xs transition ${filter === f.id ? "border-brass-500 bg-brass-500/15 text-brass-200" : "border-ink-600 text-zinc-400 hover:text-zinc-100"}`}>{f.label} <span className="text-zinc-500">{n}</span></button>;
        })}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {visible.map((s) => {
          const q = live.get(s.id);
          const checked = sel.has(s.id);
          return (
            <article key={s.id} className={`group relative overflow-hidden rounded-2xl border bg-ink-900 transition ${checked ? "border-brass-400 ring-2 ring-brass-400/40" : "border-ink-700 hover:border-ink-500"}`}>
              <Link href={`/projects/${projectId}/shots/${s.id}`} className="block">
                <div className="relative aspect-[9/16] bg-ink-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {s.thumb ? <img src={s.thumb} alt={s.id} loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-zinc-600">no image yet</div>}
                  <div className="absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/70 to-transparent p-2">
                    <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-zinc-100">{String(s.order).padStart(2, "0")}</span>
                    <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-zinc-300">{TECHNIQUE_LABEL[s.technique]} · {s.durationS}s</span>
                  </div>
                  {q ? (
                    <div className="absolute inset-0 grid place-items-center bg-ink-950/70 backdrop-blur-[1px]">
                      <div className="text-center text-xs">
                        {q.status === "running" ? <span className="mx-auto mb-2 block h-6 w-6 animate-spin rounded-full border-2 border-sky-300 border-t-transparent" /> : null}
                        <span className={q.status === "running" ? "text-sky-200" : "text-zinc-400"}>{q.status === "running" ? "Generating…" : q.status}</span>
                      </div>
                    </div>
                  ) : null}
                  {s.onScreenText ? <p className="absolute inset-x-2 bottom-2 line-clamp-2 rounded bg-black/55 px-1.5 py-0.5 text-center text-[10px] font-semibold uppercase text-white">{s.onScreenText}</p> : null}
                </div>
              </Link>
              {selectable(s) ? (
                <label className="absolute right-2 top-9 cursor-pointer rounded-md bg-black/60 p-1 opacity-70 group-hover:opacity-100" title="Select to regenerate">
                  <input type="checkbox" className="accent-brass-500" disabled={running} checked={checked} onChange={() => toggle(s.id)} />
                </label>
              ) : null}
              <div className="space-y-1.5 p-2.5">
                <p className="truncate text-xs font-medium text-zinc-200" title={s.id}>{s.id}</p>
                <p className="line-clamp-2 min-h-[2rem] text-[11px] leading-4 text-zinc-500">{s.line || s.beat || "—"}</p>
                <div className="flex flex-wrap gap-1">
                  {imageChip(s.image)}
                  {audioChip(s.audio)}
                  {clipChip(s.clip)}
                  {s.stale ? <Chip tone="bad">stale</Chip> : null}
                  {s.edited ? <Chip tone="info">edited</Chip> : null}
                  {s.versions > 1 ? <Chip>{s.versions} versions</Chip> : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
