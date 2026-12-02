"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Lib = { library: "scene" | "actor"; id: string; label: string; detail: string; src: string };
type Result = { target: { width: number; height: number }; from: { width: number; height: number }; cropped: number; upscaled: boolean; staleClips: string[]; note: string };

/**
 * Replace image: upload (button or drag-drop a PNG/JPG/WEBP) or pick a picture from the library.
 * Adds a NEW version of the shot's image; earlier versions stay. `compact` renders just a button + popover (shot cards).
 */
export function ReplaceImage({ endpoint, onDone, compact = false, dropTarget }: { endpoint: string; onDone?: () => void; compact?: boolean; dropTarget?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [lib, setLib] = useState<{ target: { width: number; height: number }; library: Lib[] } | null>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (open && !lib) fetch(endpoint, { cache: "no-store" }).then((r) => r.json()).then(setLib).catch(() => setLib({ target: { width: 0, height: 0 }, library: [] }));
  }, [open, lib, endpoint]);

  async function send(body: BodyInit, json?: boolean) {
    setBusy(true);
    setMsg(null);
    const r = await fetch(endpoint, { method: "POST", headers: json ? { "Content-Type": "application/json" } : undefined, body });
    const j = (await r.json().catch(() => ({}))) as Partial<Result> & { error?: string };
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? "Could not replace the image." }); return; }
    const bits = [`Added as a new version, fitted to ${j.target!.width}×${j.target!.height}.`];
    if ((j.cropped ?? 0) > 0.03) bits.push(`${Math.round(j.cropped! * 100)}% of the picture was cropped to fit.`);
    if (j.upscaled) bits.push("The picture was smaller than needed, so it was enlarged.");
    if (j.staleClips?.length) bits.push(`${j.staleClips.length} clip${j.staleClips.length > 1 ? "s" : ""} made from the old image ${j.staleClips.length > 1 ? "are" : "is"} now out of date.`);
    setMsg({ ok: true, text: bits.join(" ") });
    onDone?.();
    router.refresh();
  }
  function upload(file: File | undefined) {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    void send(fd);
  }

  const drop = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files[0]); },
  };

  return (
    <div className={compact ? "relative" : "space-y-3"} {...(dropTarget ? drop : {})}>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-secondary text-xs">{busy ? "Working…" : "⬆ Replace image"}</button>
        <button type="button" disabled={busy} onClick={() => setOpen((v) => !v)} className="btn-ghost text-xs">{open ? "Hide library" : "From library…"}</button>
      </div>
      {!compact ? (
        <div {...drop} className={`rounded-xl border border-dashed px-4 py-5 text-center text-xs transition ${over ? "border-brass-400 bg-brass-500/10 text-brass-200" : "border-ink-600 text-zinc-500"}`}>
          Drop a PNG, JPG or WEBP here. It is fitted to the shot&apos;s size and added as a new version; nothing is overwritten.
        </div>
      ) : null}
      {open ? (
        <div className="rounded-xl border border-ink-700 bg-ink-950 p-2">
          {lib ? (
            lib.library.length ? (
              <div className="grid max-h-56 grid-cols-4 gap-1.5 overflow-y-auto">
                {lib.library.map((l) => (
                  <button key={`${l.library}-${l.id}`} type="button" disabled={busy} title={`${l.label} · ${l.detail}`} onClick={() => { setOpen(false); void send(JSON.stringify({ library: l.library, id: l.id }), true); }} className="group overflow-hidden rounded-md border border-ink-700 text-left hover:border-brass-400">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={l.src} alt={l.label} loading="lazy" className="aspect-[9/16] w-full object-cover" />
                    <span className="block truncate px-1 py-0.5 text-[10px] text-zinc-400 group-hover:text-zinc-100">{l.label}</span>
                  </button>
                ))}
              </div>
            ) : <p className="p-2 text-xs text-zinc-500">The library has no pictures yet.</p>
          ) : <p className="p-2 text-xs text-zinc-500">Loading…</p>}
        </div>
      ) : null}
      {msg ? <p className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p> : null}
    </div>
  );
}
