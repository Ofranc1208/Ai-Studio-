"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReviewerField } from "@/components/project-actions";
import { ShotCard, type CardShot } from "@/components/shot-card";
import type { LockOptions } from "@/components/shot-locks";

type Item = { shotId: string; status: "queued" | "running" | "done" | "failed" | "cancelled"; error?: string; startedAt?: string; finishedAt?: string };
type Job = { startedAt: string; finishedAt: string | null; items: Item[] };
type Plan = { generate: string[]; skipped: { shotId: string; why: string }[] };
export type BoardShot = CardShot;

const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "missing", label: "Needs an image", test: (s: BoardShot) => s.image === "missing" },
  { id: "draft", label: "To approve", test: (s: BoardShot) => s.image === "draft" },
  { id: "approved", label: "Approved", test: (s: BoardShot) => s.image === "approved" },
] as const;

/** Storyboard: "Create storyboard" makes any missing shots and images (one GPU job at a time); each card edits, regenerates, approves and replaces in place. */
export type BoardScene = { id: string; title: string; summary: string };

/** Cards grouped under their story scene, in scene order; shots without a scene come last (or alone when there are no scenes). */
function groupsOf(shots: BoardShot[], scenes: BoardScene[]): { scene: BoardScene | null; shots: BoardShot[] }[] {
  if (!scenes.length) return [{ scene: null, shots }];
  const out = scenes.map((scene) => ({ scene: scene as BoardScene | null, shots: shots.filter((s) => s.story.sceneId === scene.id) }));
  out.push({ scene: null, shots: shots.filter((s) => !s.story.sceneId || !scenes.some((x) => x.id === s.story.sceneId)) });
  return out.filter((g) => g.shots.length);
}

export function StoryboardBoard({ projectId, shots, scenes = [], hasScript, lockOptions }: { projectId: string; shots: BoardShot[]; scenes?: BoardScene[]; hasScript: boolean; lockOptions: LockOptions }) {
  const endpoint = `/api/projects/${projectId}/storyboard`;
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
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

  async function create() {
    setBusy(true);
    setErr(null);
    setNote(null);
    if (hasScript) {
      const r = await fetch(`/api/projects/${projectId}/story`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "shots" }) });
      const j = (await r.json().catch(() => ({}))) as { added?: string[]; error?: string };
      if (!r.ok) { setBusy(false); setErr(j.error ?? "Could not make the shots."); return; }
      if (j.added?.length) setNote(`Added ${j.added.length} shot${j.added.length > 1 ? "s" : ""} for script lines that had none.`);
      router.refresh();
    }
    const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const j = (await r.json().catch(() => ({}))) as { job?: Job; error?: string };
    setBusy(false);
    if (!r.ok) setErr(/Nothing to generate/.test(j.error ?? "") ? "Every shot already has an image. Use Regenerate on a card to make a new version." : j.error ?? "Could not start.");
    else { setJob(j.job ?? null); finished.current = 0; }
  }
  async function cancel() {
    await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cancel: true }) });
    void poll();
  }

  const running = Boolean(job && !job.finishedAt);
  const live = useMemo(() => new Map((running ? job!.items : []).map((i) => [i.shotId, i])), [job, running]);
  const visible = shots.filter(FILTERS.find((f) => f.id === filter)!.test);
  const done = job?.items.filter((i) => i.status === "done").length ?? 0;
  const failed = job?.items.filter((i) => i.status === "failed") ?? [];
  const missing = plan?.generate.length ?? 0;

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center gap-3 p-4">
        <button disabled={busy || running} onClick={create} className="btn-primary px-5 py-2.5 text-sm">✦ Create storyboard</button>
        {running ? <button onClick={cancel} className="btn-danger">Stop after this one</button> : null}
        <p className="text-xs text-zinc-500">{shots.length ? `Makes pictures for the ${missing || "remaining"} shot${missing === 1 ? "" : "s"} that have none, one at a time on your GPU.` : "Turns your script into shots and makes a picture for each."}</p>
        <label className="ml-auto flex items-center gap-2 text-xs text-zinc-400">Your name <ReviewerField /></label>
        {job ? (
          <div className="w-full">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>{running ? `Making pictures… ${done}/${job.items.length}` : `Last run: ${done}/${job.items.length} done${failed.length ? ` · ${failed.length} failed` : ""}`}</span>
              {running ? <span className="text-sky-300">{job.items.find((i) => i.status === "running")?.shotId ?? ""}</span> : null}
            </div>
            <div className="mt-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-ink-800">
              {job.items.map((i) => <span key={i.shotId} title={`${i.shotId}: ${i.status}`} className={`flex-1 ${i.status === "done" ? "bg-emerald-400" : i.status === "running" ? "animate-pulse bg-sky-400" : i.status === "failed" ? "bg-red-400" : "bg-ink-600"}`} />)}
            </div>
            {failed.length ? <ul className="mt-1 text-xs text-red-300">{failed.map((f) => <li key={f.shotId}>{f.shotId}: {f.error?.slice(0, 160)}</li>)}</ul> : null}
          </div>
        ) : null}
        {note ? <p className="w-full text-xs text-emerald-300">{note}</p> : null}
        {err ? <p className="w-full text-xs text-red-300">{err}</p> : null}
      </div>

      {shots.length ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => {
              const n = shots.filter(f.test).length;
              return <button key={f.id} onClick={() => setFilter(f.id)} className={`rounded-full border px-3 py-1 text-xs transition ${filter === f.id ? "border-brass-500 bg-brass-500/15 text-brass-200" : "border-ink-600 text-zinc-400 hover:text-zinc-100"}`}>{f.label} <span className="text-zinc-500">{n}</span></button>;
            })}
          </div>
          {groupsOf(visible, scenes).map((g) => (
            <section key={g.scene?.id ?? "-"} className="space-y-2">
              {scenes.length ? (
                <h3 className="flex flex-wrap items-baseline gap-2 border-b border-ink-700 pb-1 text-sm text-zinc-200">
                  {g.scene ? <>{g.scene.title}<span className="text-xs text-zinc-500">{g.scene.summary}</span></> : <span className="text-zinc-400">Not in a scene</span>}
                </h3>
              ) : null}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {g.shots.map((s) => <ShotCard key={s.id} projectId={projectId} shot={s} queued={live.get(s.id) ?? null} busyElsewhere={running} lockOptions={lockOptions} />)}
              </div>
            </section>
          ))}
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-ink-600 px-6 py-14 text-center text-sm text-zinc-400">
          {hasScript ? "No shots yet. Press Create storyboard and each line of your script becomes a shot with a picture." : "No shots yet. Go to Story, describe your video and write (or paste) the script, then come back."}
        </div>
      )}
    </div>
  );
}
