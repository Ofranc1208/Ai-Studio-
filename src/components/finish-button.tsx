"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Done = { finish: { output: { file: string; width: number | null; height: number | null }; seconds: number; peakVramMiB: number | null }; src: string };

/**
 * "Finish: Kandinsky 2x" for a scene still. Makes a NEW 2x file beside the still
 * (creativity 0 default, 2 for soft sources); the still and its approval stay as they are.
 */
export function FinishButton({ sceneId, disabled, title }: { sceneId: string; disabled?: boolean; title?: string }) {
  const router = useRouter();
  const [creativity, setCreativity] = useState<0 | 2>(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; href?: string } | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    const r = await fetch(`/api/scenes/${sceneId}/finish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ creativity }) });
    const j = (await r.json().catch(() => ({}))) as Partial<Done> & { error?: string };
    setBusy(false);
    if (!r.ok || !j.finish) { setMsg({ ok: false, text: j.error ?? `Finish failed (${r.status}).` }); return; }
    const f = j.finish;
    setMsg({ ok: true, text: `Finished: ${f.output.file} (${f.output.width}×${f.output.height}, ${f.seconds.toFixed(1)} s${f.peakVramMiB ? `, peak ${(f.peakVramMiB / 1024).toFixed(1)} GB VRAM` : ""}).`, href: j.src });
    router.refresh();
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5">
        <button type="button" disabled={busy || disabled} title={title ?? "Kandinsky ImageSR 2.0 (MIT), x2. Adds a new file; nothing is overwritten."} onClick={run} className="btn-secondary px-3 py-1.5 text-xs">
          {busy ? "Finishing… (~30 s)" : "✦ Finish: Kandinsky 2x"}
        </button>
        <select aria-label="Creativity" value={creativity} disabled={busy} onChange={(e) => setCreativity(Number(e.target.value) as 0 | 2)} className="field w-auto px-1.5 py-1 text-[11px]" title="0 keeps the source; 2 adds detail for soft sources">
          <option value={0}>c0</option>
          <option value={2}>c2 (soft)</option>
        </select>
      </div>
      {msg ? (
        <p className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>
          {msg.text}{msg.href ? <> <a href={msg.href} target="_blank" rel="noreferrer" className="underline">Open</a></> : null}
        </p>
      ) : null}
    </div>
  );
}

export type FinishedItem = { file: string; width: number | null; height: number | null; creativity: unknown; sourceVersion: number; seconds: number; peakVramMiB: number | null; at: string };

/** Finished files of a scene, newest first, each with its provenance JSON. */
export function FinishedList({ sceneId, items }: { sceneId: string; items: FinishedItem[] }) {
  if (!items.length) return <p className="text-xs text-zinc-500">No finished files yet.</p>;
  const media = (f: string) => `/api/scenes/${sceneId}/media/${f}`;
  return (
    <ul className="space-y-1 text-xs text-zinc-400">
      {[...items].reverse().map((f) => (
        <li key={f.file}>
          <a className="text-brass-400" href={media(f.file)} target="_blank" rel="noreferrer">{f.file}</a> · {f.width}×{f.height} · from v{f.sourceVersion} · c{String(f.creativity)} · {f.seconds.toFixed(1)} s{f.peakVramMiB ? ` · peak ${(f.peakVramMiB / 1024).toFixed(1)} GB` : ""} · <a className="text-zinc-500 underline" href={media(`${f.file}.json`)} target="_blank" rel="noreferrer">provenance</a>
        </li>
      ))}
    </ul>
  );
}
