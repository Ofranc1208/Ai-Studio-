"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Brand } from "@/lib/brands/brands";
import type { ExploreResult } from "@/lib/projects/start";
import { LAST_BRAND_COOKIE } from "@/lib/projects/home";

function remember(id: string) {
  document.cookie = `${LAST_BRAND_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; SameSite=Lax`;
}

function exploreKey(brandId: string, idea: string) {
  return `${brandId}|${idea.replace(/\s+/g, " ").trim().toLowerCase()}`;
}

const DIM_LABELS: Record<string, string> = {
  brandFit: "Brand fit",
  audienceFit: "Audience",
  clarity: "Clarity",
  originality: "Originality",
  hookPotential: "Opening hook",
  visualPotential: "Visual story",
  shortFormFit: "Short video",
  audienceValue: "Audience value",
};

/**
 * Guided topic development: brand, topic, explore, refine, confirm (no project until confirm).
 */
export function StartProject({ brands: initialBrands, initialBrand }: { brands: Brand[]; initialBrand: string }) {
  const router = useRouter();
  const [brands, setBrands] = useState(initialBrands);
  const [brand, setBrand] = useState(initialBrand);
  const [idea, setIdea] = useState("");
  const [workingTitle, setWorkingTitle] = useState("");
  const [explore, setExplore] = useState<ExploreResult | null>(null);
  const [exploredFor, setExploredFor] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState<"explore" | "confirm" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const brandName = brands.find((b) => b.id === brand)?.name ?? brand;

  const currentKey = useMemo(() => exploreKey(brand, idea), [brand, idea]);
  const exploreFresh = exploredFor === currentKey && explore !== null;
  const needsExplore = exploreFresh && explore?.source === "luna";

  useEffect(() => {
    const close = (e: MouseEvent) => { if (pop.current && !pop.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  useEffect(() => {
    if (exploredFor && exploredFor !== currentKey) {
      setExplore(null);
      setExploredFor(null);
    }
  }, [currentKey, exploredFor]);

  function pick(id: string) {
    setBrand(id);
    remember(id);
    setOpen(false);
    setExplore(null);
    setExploredFor(null);
    box.current?.focus();
  }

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

  function applyTopic(next: string, title?: string) {
    setIdea(next);
    if (title) setWorkingTitle(title);
    setErr(null);
    setExplore(null);
    setExploredFor(null);
    box.current?.focus();
  }

  async function runExplore() {
    if (idea.trim().length < 3) { setErr("Enter a topic first (a few words is enough)."); box.current?.focus(); return; }
    setBusy("explore");
    setErr(null);
    const r = await fetch("/api/projects/explore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idea, brandId: brand }) });
    const j = (await r.json().catch(() => ({}))) as ExploreResult & { error?: string };
    setBusy(null);
    if (!r.ok) { setErr(j.error ?? "Could not explore this idea."); return; }
    setExplore(j);
    setExploredFor(currentKey);
    setWorkingTitle((t) => t.trim() || j.suggestedTitle || "");
  }

  async function confirmProject(e: React.FormEvent) {
    e.preventDefault();
    if (idea.trim().length < 3) { setErr("Enter a topic before confirming."); box.current?.focus(); return; }
    if (!exploreFresh) {
      setErr("Explore this idea first, or change the topic after a brand switch.");
      return;
    }
    const title = workingTitle.trim() || explore?.suggestedTitle || "";
    setBusy("confirm");
    setErr(null);
    const r = await fetch("/api/projects/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idea,
        brandId: brand,
        displayName: title || undefined,
        explored: Boolean(title),
      }),
    });
    const j = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
    setBusy(null);
    if (!r.ok || !j.id) { setErr(j.error ?? "Could not create the project."); return; }
    remember(brand);
    router.push(`/projects/${j.id}/cast`);
  }

  const dims = explore?.dimensions ?? {};
  const dimEntries = Object.entries(dims).filter(([, v]) => v && String(v).trim());

  return (
    <form onSubmit={confirmProject} className="panel space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <label htmlFor="idea" className="block text-sm font-medium text-zinc-200">Topic or story</label>
        <div ref={pop} className="relative">
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} title="Switch brand" className="rounded-full border border-ink-600 px-3 py-1 text-xs text-zinc-300 hover:border-brass-500">
            Brand: <span className="font-semibold text-zinc-50">{brandName}</span> <span className="text-zinc-500">▾</span>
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

      <textarea
        id="idea"
        ref={box}
        rows={3}
        value={idea}
        onChange={(e) => { setIdea(e.target.value); setErr(null); }}
        className="field text-base"
        placeholder="What is this short video about? One sentence is enough."
        autoFocus
        autoComplete="off"
      />

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void runExplore()} disabled={busy !== null} className="btn-secondary px-5 py-2.5 text-sm">
          {busy === "explore" ? "Evaluating…" : "Explore this idea"}
        </button>
        <button type="submit" disabled={busy !== null || !exploreFresh} className="btn-primary px-6 py-2.5 text-base hover:text-ink-950 disabled:opacity-50">
          {busy === "confirm" ? "Creating…" : "Confirm topic →"}
        </button>
      </div>

      {exploreFresh && explore ? (
        <section className="space-y-4 border-t border-ink-700 pt-4" aria-live="polite">
          {explore.note ? <p className="text-xs text-amber-200/90">{explore.note}</p> : null}
          {explore.assessment ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Assessment</p>
              <p className="mt-1 text-sm text-zinc-200">{explore.assessment}</p>
              {explore.recommendation === "keep" ? (
                <p className="mt-2 text-xs text-emerald-300">Recommendation: keep your topic — it is already strong.</p>
              ) : (
                <p className="mt-2 text-xs text-brass-300">Recommendation: consider refining or switching to one of the alternatives below.</p>
              )}
            </div>
          ) : null}

          {dimEntries.length ? (
            <dl className="grid gap-2 sm:grid-cols-2">
              {dimEntries.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-ink-700/80 bg-ink-900/40 px-3 py-2">
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{DIM_LABELS[k] ?? k}</dt>
                  <dd className="mt-0.5 text-sm text-zinc-200">{v}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {explore.alternatives.length ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Alternatives</p>
              <ul className="mt-2 space-y-2">
                {explore.alternatives.map((a) => (
                  <li key={a.topic}>
                    <button
                      type="button"
                      onClick={() => applyTopic(a.topic)}
                      className="w-full rounded-lg border border-ink-700 px-3 py-2.5 text-left hover:border-brass-500 hover:bg-ink-800/60"
                    >
                      <span className="block text-sm text-zinc-100">{a.topic}</span>
                      <span className="mt-0.5 block text-xs text-zinc-500">{a.why}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-zinc-500">Selecting an alternative updates your topic; explore again when you are ready.</p>
            </div>
          ) : null}

          <div>
            <label htmlFor="working-title" className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Working title</label>
            <input
              id="working-title"
              value={workingTitle}
              onChange={(e) => setWorkingTitle(e.target.value)}
              className="field mt-1 text-sm"
              placeholder={explore.suggestedTitle || "Title for this production"}
            />
            {needsExplore ? (
              <p className="mt-1 text-xs text-zinc-500">Title from exploration — edit if you like; confirm uses this instead of a second AI title call.</p>
            ) : null}
          </div>
        </section>
      ) : null}

      {!exploreFresh && idea.trim().length >= 3 ? (
        <p className="text-xs text-zinc-500">Explore evaluates your topic for this brand before creating a project.</p>
      ) : null}

      {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
    </form>
  );
}