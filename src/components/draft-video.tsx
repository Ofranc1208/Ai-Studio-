"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DraftJob } from "@/lib/projects/draft";

const ICON: Record<string, string> = { queued: "○", running: "◐", done: "✓", skipped: "–", waiting: "⏸", failed: "✕", cancelled: "■" };
const TONE: Record<string, string> = { done: "text-emerald-300", skipped: "text-zinc-500", running: "text-brass-300", waiting: "text-amber-300", failed: "text-red-300", cancelled: "text-zinc-500", queued: "text-zinc-500" };

/** One click from brand + idea to a reviewable draft; shows each step and can be stopped. */
export function DraftVideo({ projectId, ready, why }: { projectId: string; ready: boolean; why: string }) {
  const router = useRouter();
  const endpoint = `/api/projects/${projectId}/draft`;
  const [job, setJob] = useState<DraftJob | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);
  const wasRunning = useRef(false);
  const poll = useCallback(async () => {
    const j = (await fetch(endpoint, { cache: "no-store" }).then((r) => r.json()).catch(() => ({}))) as { job?: DraftJob | null };
    setJob(j.job ?? null);
    if (j.job) setOpen(true);
    return j.job ?? null;
  }, [endpoint]);
  useEffect(() => { const t = setTimeout(() => { void poll(); }, 0); return () => clearTimeout(t); }, [poll]);
  const running = Boolean(job && !job.finishedAt);
  const stepKey = job?.steps.map((s) => s.status).join() ?? "";
  useEffect(() => {
    if (!running) { if (wasRunning.current) { wasRunning.current = false; router.refresh(); } return; }
    wasRunning.current = true;
    const t = setInterval(() => { void poll(); }, 2000);
    return () => clearInterval(t);
  }, [running, poll, router]);
  // Refresh the page data when a step changes, so the step bar and pages show the new cast, scenes and shots.
  useEffect(() => { if (stepKey) router.refresh(); }, [stepKey, router]);

  async function start() {
    setErr("");
    const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const j = (await r.json().catch(() => ({}))) as { job?: DraftJob; error?: string };
    if (!r.ok) { setErr(j.error ?? "Could not start."); return; }
    setJob(j.job ?? null);
    setOpen(true);
  }
  async function cancel() {
    await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cancel: true }) });
    void poll();
  }

  return (
    <div className="panel p-3" data-testid="draft-video">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={start} disabled={!ready || running} className="btn-primary px-4 py-2 text-sm" data-testid="draft-start">{running ? "Drafting…" : "✦ Draft my video"}</button>
        {running ? <button type="button" onClick={cancel} className="btn-secondary px-3 py-1.5 text-xs" data-testid="draft-cancel">Stop</button> : null}
        <p className="text-xs text-zinc-400">{ready ? "Picks the cast and scenes, writes the story, splits it into short lines and 3-second cuts, then makes the stills, text cards, voices, talking clips and a preview video. You review and regenerate; every step stays editable." : why}</p>
        {job && !running ? <button type="button" onClick={() => setOpen((o) => !o)} className="btn-ghost ml-auto text-xs">{open ? "Hide last run" : "Show last run"}</button> : null}
      </div>
      {err ? <p className="mt-2 text-xs text-red-300">{err}</p> : null}
      {job && open ? (
        <ol className="mt-3 space-y-1.5" data-testid="draft-steps">
          {job.steps.map((s) => (
            <li key={s.id} className="flex flex-wrap gap-x-2 text-sm sm:flex-nowrap" data-status={s.status}>
              <span className={`w-4 shrink-0 ${TONE[s.status]}`}>{ICON[s.status]}</span>
              <span className="min-w-0 flex-1 text-zinc-200 sm:w-56 sm:flex-none sm:shrink-0">{s.label}</span>
              <span className={`min-w-0 basis-full pl-6 text-xs leading-5 sm:basis-auto sm:pl-0 ${TONE[s.status]}`}>{s.detail || s.status}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
