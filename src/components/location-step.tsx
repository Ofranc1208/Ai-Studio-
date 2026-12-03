"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type LocationOption = { id: string; name: string; category: string; mood: string; why: string; thumb: string | null; angles: number };
type Pick = { id: string; why: string };

/** Scenes step: pick 1-3 locations (first = main set); Luna can suggest the top 3 with reasons. */
export function LocationStep({ projectId, options, initial }: { projectId: string; options: LocationOption[]; initial: Pick[] }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<Pick[]>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [sugg, setSugg] = useState<{ picks: Pick[]; source: string } | null>(null);
  const [busy, setBusy] = useState<"save" | "suggest" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = JSON.stringify(chosen) !== saved;
  const byId = new Map(options.map((o) => [o.id, o]));
  const toggle = (id: string, why = "") => setChosen((c) => (c.some((x) => x.id === id) ? c.filter((x) => x.id !== id) : c.length >= 3 ? c : [...c, { id, why }]));

  async function suggest() {
    setBusy("suggest");
    const r = await fetch(`/api/projects/${projectId}/locations`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "suggest" }) });
    const j = (await r.json().catch(() => ({}))) as { picks?: Pick[]; source?: string; error?: string };
    setBusy(null);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? "Could not get suggestions." }); return; }
    setSugg({ picks: j.picks ?? [], source: j.source ?? "" });
  }
  async function save() {
    setBusy("save");
    setMsg(null);
    const r = await fetch(`/api/projects/${projectId}/locations`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locations: chosen.map((c) => ({ locationId: c.id, why: c.why })) }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? "Could not save." }); return; }
    setSaved(JSON.stringify(chosen));
    setMsg({ ok: true, text: "Saved. Every shot prompt now includes these sets." });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center gap-3 p-3">
        <p className="text-sm text-zinc-300">{chosen.length ? <>Sets: <b className="text-zinc-50">{chosen.map((c) => byId.get(c.id)?.name ?? c.id).join(", ")}</b> <span className="text-xs text-zinc-500">(first is the main set)</span></> : "No location picked yet."}</p>
        <button type="button" onClick={save} disabled={busy !== null || !dirty || !chosen.length} className="btn-primary">{busy === "save" ? "Saving…" : dirty ? "Save scenes" : "Saved ✓"}</button>
        <button type="button" onClick={suggest} disabled={busy !== null} className="btn-secondary px-3 py-1.5 text-xs" data-testid="suggest-scenes">{busy === "suggest" ? "Thinking…" : "✦ Suggest top 3"}</button>
        <Link href="/scenes" className="btn-ghost ml-auto text-xs">Scene library</Link>
        {msg ? <p className={`w-full text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p> : null}
      </div>
      {sugg ? (
        <div className="panel space-y-2 p-3" data-testid="scene-suggestions">
          <p className="text-xs text-zinc-500">Top 3 for this video{sugg.source === "luna" ? " (picked by Luna from your brand, idea and cast)" : " (word match; the AI writer was not used)"}:</p>
          {sugg.picks.map((x, k) => (
            <div key={x.id} className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {byId.get(x.id)?.thumb ? <img src={byId.get(x.id)!.thumb!} alt="" className="h-10 w-16 rounded object-cover" /> : null}
              <p className="min-w-0 flex-1 text-sm text-zinc-300"><b className="text-zinc-50">{k + 1}. {byId.get(x.id)?.name ?? x.id}</b> · {x.why}</p>
              <button type="button" onClick={() => toggle(x.id, x.why)} disabled={chosen.some((c) => c.id === x.id)} className="btn-ghost px-2 py-1 text-xs">{chosen.some((c) => c.id === x.id) ? "Picked" : "Use"}</button>
            </div>
          ))}
          <button type="button" onClick={() => setChosen(sugg.picks.slice(0, 3))} className="btn-secondary px-3 py-1 text-xs">Use all three</button>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
        {options.map((o) => {
          const k = chosen.findIndex((c) => c.id === o.id);
          return (
            <button key={o.id} type="button" onClick={() => toggle(o.id)} className={`overflow-hidden rounded-xl border text-left transition ${k >= 0 ? "border-brass-400 ring-1 ring-brass-400" : "border-ink-700 hover:border-ink-500"}`} title={o.why}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {o.thumb ? <img src={o.thumb} alt={o.name} className="aspect-video w-full object-cover" loading="lazy" /> : <div className="aspect-video w-full bg-ink-800" />}
              <div className="p-2">
                <p className="text-sm font-semibold text-zinc-100">{k >= 0 ? <span className="mr-1 rounded bg-brass-500 px-1.5 text-[10px] text-ink-950">{k === 0 ? "MAIN" : k + 1}</span> : null}{o.name}</p>
                <p className="truncate text-xs text-zinc-500">{o.category} · {o.angles} angles · {o.mood}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
