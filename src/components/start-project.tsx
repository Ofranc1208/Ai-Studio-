"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Brand } from "@/lib/brands/brands";
import { LAST_BRAND_COOKIE } from "@/lib/projects/home";

/** Remember the brand for next time (a cookie, so the server can default the chip). */
function remember(id: string) {
  document.cookie = `${LAST_BRAND_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; SameSite=Lax`;
}

/**
 * The one way to start a project (home and /projects/new): say what the video is about, press Start.
 * The brand is a small chip (last used, tap to switch); "Give me ideas" offers three topics for it.
 */
export function StartProject({ brands: initialBrands, initialBrand }: { brands: Brand[]; initialBrand: string }) {
  const router = useRouter();
  const [brands, setBrands] = useState(initialBrands);
  const [brand, setBrand] = useState(initialBrand);
  const [idea, setIdea] = useState("");
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState("");
  const [ideas, setIdeas] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<"start" | "ideas" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const brandName = brands.find((b) => b.id === brand)?.name ?? brand;

  useEffect(() => {
    const close = (e: MouseEvent) => { if (pop.current && !pop.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  function pick(id: string) { setBrand(id); remember(id); setOpen(false); setIdeas([]); setNote(null); box.current?.focus(); }

  async function addBrand() {
    if (!adding.trim()) return;
    const r = await fetch("/api/brands", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: adding }) });
    const j = (await r.json().catch(() => ({}))) as { brand?: Brand; error?: string };
    if (!r.ok || !j.brand) { setErr(j.error ?? "Could not add the brand."); return; }
    const nb = j.brand;
    setBrands((l) => (l.some((b) => b.id === nb.id) ? l : [...l, nb]));
    setAdding("");
    pick(nb.id);
  }

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (idea.trim().length < 3) { setErr("Tell me what the video is about (a few words is enough)."); box.current?.focus(); return; }
    setBusy("start"); setErr(null);
    const r = await fetch("/api/projects/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idea, brandId: brand }) });
    const j = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
    if (!r.ok || !j.id) { setErr(j.error ?? "Could not start the project."); setBusy(null); return; }
    remember(brand);
    router.push(`/projects/${j.id}/cast`);
  }

  async function giveIdeas() {
    setBusy("ideas"); setErr(null); setNote(null);
    const r = await fetch("/api/projects/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ brandId: brand }) });
    const j = (await r.json().catch(() => ({}))) as { ideas?: string[]; note?: string; error?: string };
    setBusy(null);
    if (!r.ok) { setErr(j.error ?? "Could not get ideas."); return; }
    setIdeas(j.ideas ?? []);
    setNote(j.note ?? null);
  }

  return (
    <form onSubmit={start} className="panel space-y-3 p-5">
      <label htmlFor="idea" className="block text-sm font-medium text-zinc-200">What&apos;s your video about?</label>
      <input id="idea" ref={box} value={idea} onChange={(e) => { setIdea(e.target.value); setErr(null); }} className="field text-base" placeholder="A sentence or a topic, like: does a sunny window give you vitamin D?" autoFocus autoComplete="off" />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy !== null} className="btn-primary px-6 py-2.5 text-base hover:text-ink-950">{busy === "start" ? "Starting…" : "Start"}</button>
        <button type="button" onClick={giveIdeas} disabled={busy !== null} className="btn-ghost text-sm">{busy === "ideas" ? "Thinking…" : "✦ Give me ideas"}</button>
        <div ref={pop} className="relative ml-auto">
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} title="Tap to switch brand" className="rounded-full border border-ink-600 px-3 py-1 text-xs text-zinc-300 hover:border-brass-500">
            for <span className="font-semibold text-zinc-50">{brandName}</span> <span className="text-zinc-500">▾</span>
          </button>
          {open ? (
            <div className="absolute right-0 top-9 z-10 w-60 rounded-xl border border-ink-600 bg-ink-900 p-1.5 shadow-2xl">
              {brands.map((b) => (
                <button key={b.id} type="button" onClick={() => pick(b.id)} className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-ink-800 ${b.id === brand ? "text-brass-300" : "text-zinc-200"}`}>{b.name}{b.id === brand ? " ✓" : ""}</button>
              ))}
              <div className="mt-1 flex gap-1 border-t border-ink-700 p-1.5 pt-2">
                <input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addBrand(); } }} className="field !py-1 text-xs" placeholder="＋ New brand name" />
                <button type="button" onClick={() => void addBrand()} className="btn-secondary px-2 text-xs">Add</button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {ideas.length ? (
        <ul className="space-y-1.5 pt-1" aria-label="Ideas">
          {ideas.map((t) => (
            <li key={t}><button type="button" onClick={() => { setIdea(t); setErr(null); box.current?.focus(); }} className="w-full rounded-lg border border-ink-700 px-3 py-2 text-left text-sm text-zinc-200 hover:border-brass-500 hover:bg-ink-800/60">{t}</button></li>
          ))}
        </ul>
      ) : null}
      {note ? <p className="text-xs text-zinc-500">{note}</p> : null}
      {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
    </form>
  );
}
