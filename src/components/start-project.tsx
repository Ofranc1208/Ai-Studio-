"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Brand } from "@/lib/brands/brands";
import type { ExploreResult } from "@/lib/projects/start/discover";
import type { HeadlineResult } from "@/lib/projects/start/headline";
import { TOPIC_TEXT_MAX, YOUTUBE_TITLE_MAX, youtubeHeadlineError } from "@/lib/projects/start/text";
import { LAST_BRAND_COOKIE } from "@/lib/projects/home";

function remember(id: string) {
  document.cookie = `${LAST_BRAND_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; SameSite=Lax`;
}

function exploreKey(brandId: string, idea: string) {
  return `${brandId}|${idea.replace(/\s+/g, " ").trim().toLowerCase()}`;
}

const PLATFORMS = ["YouTube Shorts", "TikTok", "Instagram", "Facebook", "Reddit", "X", "Quora", "Medium"] as const;

type Pick = "original" | number;

/**
 * Creative Studio composer, topic discovery, and YouTube Shorts headline approval.
 * Choosing a direction does not call the model again. A project is created only when the headline is approved.
 */
export function StartProject({ brands: initialBrands, initialBrand }: { brands: Brand[]; initialBrand: string }) {
  const [brands, setBrands] = useState(initialBrands);
  const [brand, setBrand] = useState(initialBrand);
  const [source, setSource] = useState("");
  const [explore, setExplore] = useState<ExploreResult | null>(null);
  const [exploredFor, setExploredFor] = useState<string | null>(null);
  const [pick, setPick] = useState<Pick>("original");
  const [draftTopic, setDraftTopic] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [headline, setHeadline] = useState("");
  const [headlineNote, setHeadlineNote] = useState<string | null>(null);
  const [headlineFrom, setHeadlineFrom] = useState<HeadlineResult["source"] | null>(null);
  const [headlineFor, setHeadlineFor] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState<"explore" | "headline" | "approve" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const exploreReq = useRef(0);
  const headlineReq = useRef(0);
  const approveKey = useRef("");
  const brandName = brands.find((b) => b.id === brand)?.name ?? brand;

  const currentKey = useMemo(() => exploreKey(brand, source), [brand, source]);
  const exploreFresh = exploredFor === currentKey && explore !== null;
  const topicKey = useMemo(() => exploreKey(brand, draftTopic), [brand, draftTopic]);
  const headlineFresh = headlineFor === topicKey && headline.trim().length > 0;
  const headlineProblem = youtubeHeadlineError(headline);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (pop.current && !pop.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  function clearHeadline() {
    headlineReq.current += 1;
    setHeadline("");
    setHeadlineNote(null);
    setHeadlineFrom(null);
    setHeadlineFor(null);
    setCreatedId(null);
    approveKey.current = "";
    setBusy(null);
  }

  function clearExplore() {
    exploreReq.current += 1;
    setExplore(null);
    setExploredFor(null);
    setPick("original");
    setDraftTopic("");
    setDraftTitle("");
    clearHeadline();
  }

  function pickBrand(id: string) {
    setBrand(id);
    remember(id);
    setOpen(false);
    clearExplore();
    box.current?.focus();
  }

  function applySource(next: string) {
    if (next.length > TOPIC_TEXT_MAX) {
      setErr(`That source is ${next.length.toLocaleString()} characters. The limit is ${TOPIC_TEXT_MAX.toLocaleString()}. It was not shortened.`);
      return;
    }
    setSource(next);
    setErr(null);
    clearExplore();
  }

  function choose(next: Pick, topic: string, title: string) {
    setPick(next);
    setDraftTopic(topic);
    setDraftTitle(title);
    setErr(null);
    clearHeadline();
  }

  function editTopic(next: string) {
    setDraftTopic(next);
    setErr(null);
    if (headlineFor && exploreKey(brand, next) !== headlineFor) clearHeadline();
  }

  async function addBrand() {
    if (!adding.trim()) return;
    const r = await fetch("/api/brands", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: adding }) });
    const j = (await r.json().catch(() => ({}))) as { brand?: Brand; error?: string };
    if (!r.ok || !j.brand) { setErr(j.error ?? "Could not add the brand."); return; }
    setBrands((l) => (l.some((b) => b.id === j.brand!.id) ? l : [...l, j.brand!]));
    setAdding("");
    pickBrand(j.brand.id);
  }

  async function onUpload(file: File | undefined) {
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!name.endsWith(".txt") && !name.endsWith(".md") && !name.endsWith(".markdown")) {
      setErr("Upload a plain-text (.txt) or Markdown (.md) file.");
      return;
    }
    const text = (await file.text()).replace(/^\uFEFF/, "");
    if (text.trim().length < 3) { setErr("That file has no usable text."); return; }
    applySource(text);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function runExplore() {
    if (source.trim().length < 3) { setErr("Enter a topic, paste a story, or upload a text file."); box.current?.focus(); return; }
    const mine = ++exploreReq.current;
    const key = currentKey;
    setBusy("explore");
    setErr(null);
    try {
      const r = await fetch("/api/projects/explore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idea: source, brandId: brand }) });
      const j = (await r.json().catch(() => ({}))) as ExploreResult & { error?: string };
      if (mine !== exploreReq.current) return;
      if (!r.ok) { setErr(j.error ?? "Could not explore this topic."); return; }
      setExplore(j);
      setExploredFor(key);
      setPick("original");
      setDraftTopic(source.trim());
      setDraftTitle(j.suggestedTitle || "");
      clearHeadline();
    } catch {
      if (mine === exploreReq.current) setErr("Could not explore this topic.");
    } finally {
      if (mine === exploreReq.current) setBusy(null);
    }
  }

  async function runHeadline() {
    const topic = draftTopic.trim();
    if (topic.length < 3) { setErr("Select or write a topic first."); return; }
    const mine = ++headlineReq.current;
    const key = topicKey;
    setBusy("headline");
    setErr(null);
    setCreatedId(null);
    try {
      const r = await fetch("/api/projects/headline", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, source, brandId: brand }) });
      const j = (await r.json().catch(() => ({}))) as HeadlineResult & { error?: string };
      if (mine !== headlineReq.current) return;
      if (!r.ok) { setErr(j.error ?? "Could not write a headline."); return; }
      setHeadline(j.headline ?? "");
      setHeadlineNote(j.note ?? null);
      setHeadlineFrom(j.source);
      setHeadlineFor(j.headline ? key : null);
      approveKey.current = "";
    } catch {
      if (mine === headlineReq.current) setErr("Could not write a headline.");
    } finally {
      if (mine === headlineReq.current) setBusy(null);
    }
  }

  async function approve(e: React.FormEvent) {
    e.preventDefault();
    const problem = youtubeHeadlineError(headline);
    if (problem) { setErr(problem); return; }
    if (!approveKey.current) approveKey.current = crypto.randomUUID();
    const key = approveKey.current;
    setBusy("approve");
    setErr(null);
    try {
      const r = await fetch("/api/projects/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: draftTopic,
          originalIdea: source,
          brandId: brand,
          displayName: draftTitle.trim() || undefined,
          explored: Boolean(draftTitle.trim()),
          youtubeHeadline: headline.trim(),
          idempotencyKey: key,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!r.ok || !j.id) { setErr(j.error ?? "Could not create the production. You can approve again with the same headline."); return; }
      setCreatedId(j.id);
      remember(brand);
    } catch {
      setErr("Could not create the production. You can approve again with the same headline.");
    } finally {
      setBusy(null);
    }
  }

  async function copyHeadline() {
    try {
      await navigator.clipboard.writeText(headline.trim());
    } catch {
      setErr("Could not copy the headline.");
    }
  }

  const selectedOriginal = pick === "original";

  return (
    <form onSubmit={approve} className="space-y-5">
      <section className="panel p-3">
        <label htmlFor="idea" className="sr-only">Topic or story</label>
        <textarea
          id="idea"
          ref={box}
          rows={3}
          value={source}
          onChange={(e) => applySource(e.target.value)}
          className="w-full resize-y bg-transparent px-2 py-1.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
          placeholder="A short topic, or paste a longer story."
          autoFocus
          autoComplete="off"
        />
        <div className="mt-1 flex items-center gap-2 border-t border-ink-700/80 px-1 pt-2">
          <label className="inline-flex h-9 cursor-pointer items-center rounded-lg px-2.5 text-sm text-zinc-400 hover:bg-ink-800 hover:text-zinc-100" title="Plain text or Markdown">
            Upload
            <input ref={fileRef} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" className="sr-only" onChange={(e) => void onUpload(e.target.files?.[0])} />
          </label>
          {source.trim().length ? <span className="text-xs text-zinc-500">{source.trim().length.toLocaleString()}</span> : null}
          <div ref={pop} className="relative ml-auto">
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex h-9 items-center rounded-lg px-2.5 text-sm text-zinc-300 hover:bg-ink-800">
              {brandName} <span className="ml-1 text-zinc-500">▾</span>
            </button>
            {open ? (
              <div className="absolute right-0 bottom-11 z-10 w-60 rounded-xl border border-ink-600 bg-ink-900 p-1.5 shadow-2xl">
                {brands.map((b) => (
                  <button key={b.id} type="button" onClick={() => pickBrand(b.id)} className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-ink-800 ${b.id === brand ? "text-brass-300" : "text-zinc-200"}`}>{b.name}{b.id === brand ? " ✓" : ""}</button>
                ))}
                <div className="mt-1 flex gap-1 border-t border-ink-700 p-1.5 pt-2">
                  <input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addBrand(); } }} className="field !py-1 text-xs" placeholder="＋ New brand name" />
                  <button type="button" onClick={() => void addBrand()} className="btn-secondary px-2 text-xs">Add</button>
                </div>
              </div>
            ) : null}
          </div>
          <button type="button" onClick={() => void runExplore()} disabled={busy !== null} className="btn-primary h-9 px-3.5 text-sm hover:text-ink-950">
            {busy === "explore" ? "Exploring…" : "Explore topic"}
          </button>
        </div>
      </section>

      {exploreFresh && explore ? (
        <section className="space-y-3" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">01 — Topic discovery{explore.source === "model" ? "" : explore.source === "off" ? " · model off" : " · not a model evaluation"}</p>
          {explore.note ? <p className="text-sm text-amber-200/90">{explore.note}</p> : null}
          {explore.assessment ? <p className="text-sm leading-relaxed text-zinc-300">{explore.assessment}</p> : null}
          {explore.strengths ? <p className="text-sm text-zinc-300"><span className="text-emerald-300">Strengths. </span>{explore.strengths}</p> : null}
          {explore.weaknesses ? <p className="text-sm text-zinc-300"><span className="text-brass-300">Limits. </span>{explore.weaknesses}</p> : null}
          {explore.recommendation === "keep" && explore.source === "model" ? <p className="text-sm text-emerald-300">Your original topic is the strongest option.</p> : null}

          <button type="button" onClick={() => choose("original", source.trim(), explore.suggestedTitle)} className={`w-full rounded-lg border px-3 py-2.5 text-left ${selectedOriginal ? "border-brass-500 bg-brass-500/10" : "border-ink-700 hover:border-brass-500/60"}`}>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Keep my original · {explore.suggestedTitle}</span>
            <span className="mt-1 block line-clamp-2 text-sm text-zinc-100">{source.trim()}</span>
          </button>

          {explore.alternatives.length ? (
            <ol className="space-y-2">
              {explore.alternatives.map((a, i) => (
                <li key={`${i}-${a.topic}`}>
                  <button type="button" onClick={() => choose(i, a.topic, a.title)} className={`w-full rounded-lg border px-3 py-2.5 text-left ${pick === i ? "border-brass-500 bg-brass-500/10" : "border-ink-700 hover:border-brass-500/60"}`}>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">0{i + 1} · {a.title}</span>
                    <span className="mt-1 block text-sm text-zinc-100">{a.topic}</span>
                    <span className="mt-1 block text-xs text-zinc-400">{[a.angle, a.audienceValue, a.brandRelevance, a.why].filter(Boolean).join(" · ")}</span>
                  </button>
                </li>
              ))}
            </ol>
          ) : null}
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="selected-topic" className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Selected topic</label>
              <textarea id="selected-topic" rows={2} value={draftTopic} onChange={(e) => editTopic(e.target.value)} className="field mt-1 text-sm" />
            </div>
            <div>
              <label htmlFor="internal-name" className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Internal name</label>
              <input id="internal-name" value={draftTitle} onChange={(e) => { setDraftTitle(e.target.value); approveKey.current = ""; }} className="field mt-1 text-sm" />
            </div>
          </div>
        </section>
      ) : null}

      {exploreFresh ? (
        <section className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">02 — Platform content</p>
          <ul className="panel divide-y divide-ink-700 overflow-hidden p-0">
            {PLATFORMS.map((name) => {
              const live = name === "YouTube Shorts";
              return (
                <li key={name} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span className={live ? "text-zinc-100" : "text-zinc-500"}>{name}</span>
                  {live ? (
                    <button type="button" onClick={() => void runHeadline()} disabled={busy !== null} className="btn-primary h-8 px-3 text-xs hover:text-ink-950">
                      {busy === "headline" ? "Writing…" : "Generate headline"}
                    </button>
                  ) : <span className="text-xs text-zinc-600">Later</span>}
                </li>
              );
            })}
          </ul>

          {headlineFresh || headlineNote ? (
            <div className="space-y-2">
              {headlineNote ? <p className="text-sm text-amber-200/90">{headlineNote}</p> : null}
              {headlineFrom ? <p className="text-xs text-zinc-500">{headlineFrom === "model" ? "From the headline model. Edit it if you want." : headlineFrom === "off" ? "Model off. This is not an evaluation." : "Not a model headline. Type one to approve."}</p> : null}
              <label htmlFor="yt-headline" className="text-xs font-semibold uppercase tracking-wide text-zinc-500">YouTube Shorts headline</label>
              <input id="yt-headline" value={headline} onChange={(e) => {
                setHeadline(e.target.value);
                setCreatedId(null);
                approveKey.current = "";
                if (busy === "headline") {
                  headlineReq.current += 1;
                  setBusy(null);
                }
              }} className="field text-sm" maxLength={YOUTUBE_TITLE_MAX + 20} />
              <p className={`text-xs ${headlineProblem ? "text-red-400" : "text-zinc-500"}`}>{headline.trim().length}/{YOUTUBE_TITLE_MAX}{headlineProblem ? ` · ${headlineProblem}` : ""}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void copyHeadline()} className="btn-ghost text-sm" disabled={!headline.trim()}>Copy</button>
                <button type="button" onClick={() => void runHeadline()} className="btn-ghost text-sm" disabled={busy !== null}>Regenerate</button>
                <button type="submit" className="btn-primary h-9 px-3.5 text-sm hover:text-ink-950" disabled={busy !== null || Boolean(headlineProblem)}>
                  {busy === "approve" ? "Saving…" : "Approve headline"}
                </button>
              </div>
              {createdId ? <p className="text-sm text-emerald-300">Production saved. <a className="text-brass-300 underline" href={`/projects/${createdId}`}>Open it</a> when you are ready for cast. The story is not written yet.</p> : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
    </form>
  );
}
