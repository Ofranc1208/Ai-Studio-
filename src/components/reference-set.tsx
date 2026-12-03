"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MadeWithList, type MadeWithItem } from "@/components/made-with";
import { ReviewerField } from "@/components/project-actions";
import { useReviewer } from "@/components/review/use-post";
import { Chip } from "@/components/ui";

export type TileVersion = { version: number; src: string; current: boolean; /** File in the actor folder and the ComfyUI prompt that made it (for "How this was made"). */ file?: string; promptId?: string | null };
export type Tile = { angle: string; label: string; state: "missing" | "pending" | "approved" | "rejected" | "stale"; reason?: string; versions: TileVersion[] };

const TONE = { missing: "muted", pending: "warn", approved: "ok", rejected: "bad", stale: "bad" } as const;
const TEXT = { missing: "Not made yet", pending: "To approve", approved: "✓ Approved", rejected: "Rejected", stale: "Out of date" } as const;

/** Turnaround sheet: the master plus six angles, each made from the master only, versioned, approved one by one. */
export function ReferenceSet({ actorId, master, masterFile, tiles }: { actorId: string; master: string | null; /** Master portrait file name in the actor folder. */ masterFile?: string | null; tiles: Tile[] }) {
  const router = useRouter();
  const api = `/api/actors/${actorId}/angles`;
  const [by] = useReviewer();
  const [working, setWorking] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const missing = tiles.filter((t) => t.state === "missing").map((t) => t.angle);
  const madeItems: MadeWithItem[] = [
    ...(masterFile ? [{ id: "master", label: "Master", lookup: { root: "actors" as const, rel: `${actorId}/${masterFile}`, kind: "actor-portrait" as const, label: "Actor master portrait" } }] : []),
    ...tiles.flatMap((t) => {
      const v = t.versions.find((x) => x.current) ?? t.versions[t.versions.length - 1];
      return v?.file ? [{ id: t.angle, label: `${t.label} v${v.version}`, lookup: { root: "actors" as const, rel: `${actorId}/${v.file}`, promptId: v.promptId ?? null, kind: "actor-angle" as const, label: `Actor angle: ${t.label} v${v.version}` } }] : [];
    }),
  ];

  async function call(body: Record<string, unknown>) {
    const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string; graph?: Record<string, unknown>; prompt?: string; seed?: number };
    return { ok: r.ok, j };
  }
  async function generate(angle: string) {
    setWorking(angle);
    setMsg(null);
    const r = await call({ action: "generate", angle });
    setWorking(null);
    setMsg(r.ok ? { ok: true, text: "New version added. It is not approved until you approve it." } : { ok: false, text: r.j.error ?? "Failed." });
    router.refresh();
    return r.ok;
  }
  async function generateSet() {
    if (!window.confirm(`Make ${missing.length} picture${missing.length > 1 ? "s" : ""} from the master, one after another? Each takes about a minute on your GPU.`)) return;
    for (const [i, a] of missing.entries()) {
      setProgress(`Making ${tiles.find((t) => t.angle === a)!.label} (${i + 1} of ${missing.length})…`);
      if (!(await generate(a))) break;
    }
    setProgress(null);
  }
  async function dryRun() {
    const a = missing[0] ?? tiles[0]!.angle;
    setMsg(null);
    const r = await call({ action: "generate", angle: a, dryRun: true });
    setMsg(r.ok ? { ok: true, text: `Dry run OK for “${a}”: the recipe is ready (${Object.keys(r.j.graph ?? {}).length} steps, seed ${r.j.seed}). Nothing was sent to the GPU.` } : { ok: false, text: r.j.error ?? "Dry run failed." });
  }
  async function act(body: Record<string, unknown>) {
    const r = await call(body);
    setMsg(r.ok ? null : { ok: false, text: r.j.error ?? "Failed." });
    router.refresh();
  }
  async function upload(angle: string, file: File | undefined) {
    if (!file) return;
    const fd = new FormData();
    fd.append("angle", angle);
    fd.append("file", file);
    setWorking(angle);
    const r = await fetch(api, { method: "POST", body: fd });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setWorking(null);
    setMsg(r.ok ? { ok: true, text: "Uploaded as a new version." } : { ok: false, text: j.error ?? "Upload failed." });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={Boolean(working) || Boolean(progress) || missing.length === 0 || !master} onClick={generateSet} className="btn-primary">{missing.length ? `✦ Generate reference set (${missing.length} missing)` : "Reference set complete"}</button>
        <button type="button" disabled={Boolean(working) || !master} onClick={dryRun} className="btn-secondary text-xs">Dry run</button>
        <span className="text-xs text-zinc-500">Every angle is made from the master picture only, never from another angle.</span>
        <label className="ml-auto flex items-center gap-2 text-xs text-zinc-400">Your name <ReviewerField /></label>
        {progress ? <p className="w-full text-xs text-sky-300">{progress}</p> : null}
        {msg ? <p className={`w-full text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p> : null}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5 xl:grid-cols-9">
        <figure className="space-y-1.5 rounded-xl border border-brass-500/50 p-1.5">
          <div className="aspect-[9/16] overflow-hidden rounded-lg bg-ink-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {master ? <img src={master} alt="Master" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-zinc-600">no master</div>}
          </div>
          <figcaption className="px-1 pb-1 text-xs"><p className="font-medium text-zinc-100">Master</p><p className="text-zinc-500">the source of identity</p></figcaption>
        </figure>
        {tiles.map((t) => <AngleTile key={t.angle} t={t} busy={working === t.angle || Boolean(progress)} by={by} onGenerate={() => generate(t.angle)} onUse={(version) => act({ action: "use", angle: t.angle, version })} onReview={(decision) => act({ action: "review", angle: t.angle, decision, by })} onUpload={(f) => upload(t.angle, f)} />)}
      </div>
      {madeItems.length ? (
        <div className="space-y-2 rounded-xl border border-ink-700 p-3">
          <p className="text-xs font-semibold text-zinc-300">How these were made <span className="font-normal text-zinc-500">Pick a picture to see its recipe, prompt, seed and which pictures went in, or open its exact graph in ComfyUI.</span></p>
          <MadeWithList items={madeItems} />
        </div>
      ) : null}
    </div>
  );
}

function AngleTile({ t, busy, by, onGenerate, onUse, onReview, onUpload }: { t: Tile; busy: boolean; by: string; onGenerate: () => void; onUse: (v: number) => void; onReview: (d: "approve" | "reject") => void; onUpload: (f: File | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const curIdx = Math.max(0, t.versions.findIndex((v) => v.current));
  const [idx, setIdx] = useState<number | null>(null);
  const i = idx ?? curIdx;
  const v = t.versions[i];
  return (
    <figure className={`space-y-1.5 rounded-xl border p-1.5 ${t.state === "approved" ? "border-emerald-500/50" : "border-ink-700"}`}>
      <div className="relative aspect-[9/16] overflow-hidden rounded-lg bg-ink-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {v ? <img src={v.src} alt={t.label} loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center px-2 text-center text-[11px] text-zinc-600">not made yet</div>}
        {busy ? <div className="absolute inset-0 grid place-items-center bg-ink-950/75"><span className="h-6 w-6 animate-spin rounded-full border-2 border-sky-300 border-t-transparent" /></div> : null}
        {t.versions.length > 1 ? (
          <div className="absolute inset-x-0 bottom-1.5 flex items-center justify-center gap-1.5">
            <button type="button" aria-label="Previous version" disabled={i === 0} onClick={() => setIdx(i - 1)} className="grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white disabled:opacity-30">‹</button>
            <span className="rounded-full bg-black/70 px-2 py-0.5 text-[10px] text-zinc-100">v{v?.version} of {t.versions.length}</span>
            <button type="button" aria-label="Next version" disabled={i === t.versions.length - 1} onClick={() => setIdx(i + 1)} className="grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white disabled:opacity-30">›</button>
          </div>
        ) : null}
      </div>
      <figcaption className="space-y-1.5 px-1 pb-1 text-xs">
        <div className="flex items-center justify-between gap-1"><p className="font-medium text-zinc-100">{t.label}</p><Chip tone={TONE[t.state]} title={t.reason}>{TEXT[t.state]}</Chip></div>
        {v && !v.current ? <button type="button" onClick={() => { onUse(v.version); setIdx(null); }} className="btn-secondary w-full px-2 py-1 text-[11px]">Use this version</button> : null}
        <div className="flex flex-wrap gap-1">
          <button type="button" disabled={busy} onClick={onGenerate} className="btn-secondary px-2 py-1 text-[11px]">{t.state === "missing" ? "Generate" : "↻ Regenerate"}</button>
          <input ref={input} type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-ghost px-2 py-1 text-[11px]">⬆ Upload</button>
        </div>
        {t.state === "pending" || t.state === "rejected" ? (
          <div className="flex gap-1">
            <button type="button" disabled={!by.trim()} title={by.trim() ? "" : "Type your name first"} onClick={() => onReview("approve")} className="btn-ok px-2 py-1 text-[11px]">Approve</button>
            {t.state === "pending" ? <button type="button" disabled={!by.trim()} onClick={() => onReview("reject")} className="btn-danger px-2 py-1 text-[11px]">Reject</button> : null}
          </div>
        ) : null}
      </figcaption>
    </figure>
  );
}
