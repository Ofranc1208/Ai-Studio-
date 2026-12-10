"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Brand } from "@/lib/brands/brands";
import type { ExploreResult } from "@/lib/projects/start/discover";
import type { EvalResult } from "@/lib/projects/start/evaluate";
import { TOPIC_TEXT_MAX } from "@/lib/projects/start/text";
import { LAST_BRAND_COOKIE } from "@/lib/projects/home";
import { DECISION_STORAGE_KEY, parseRememberedDecision, type RememberedDecision } from "@/lib/projects/start/decision-memory";
import { ResearchBrief, type BriefView } from "./research-brief";

function remember(id: string) {
  document.cookie = `${LAST_BRAND_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; SameSite=Lax`;
}

function exploreKey(brandId: string, idea: string) {
  return `${brandId}|${idea.replace(/\s+/g, " ").trim().toLowerCase()}`;
}

function readDecisionRaw(): string {
  try { return sessionStorage.getItem(DECISION_STORAGE_KEY) ?? ""; }
  catch { return ""; }
}

function writeDecision(value: RememberedDecision | null) {
  try {
    if (!value) sessionStorage.removeItem(DECISION_STORAGE_KEY);
    else sessionStorage.setItem(DECISION_STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* A private tab still works for this visit. Refresh will not restore it. */
  }
}

/**
 * Creative Studio: owner source → three topic ideas → owner selects one. No production steps.
 */
export function StartProject({ brands: initialBrands, initialBrand }: { brands: Brand[]; initialBrand: string }) {
  const [brands, setBrands] = useState(initialBrands);
  const [brand, setBrand] = useState(initialBrand);
  const [source, setSource] = useState("");
  const [explore, setExplore] = useState<ExploreResult | null>(null);
  const [exploredFor, setExploredFor] = useState<string | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [evaluation, setEvaluation] = useState<EvalResult | null>(null);
  const [evalFor, setEvalFor] = useState<string | null>(null);
  const [evalBusy, setEvalBusy] = useState(false);
  const [openCriteria, setOpenCriteria] = useState(false);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [brief, setBrief] = useState<BriefView | null>(null);
  const [draft, setDraft] = useState<BriefView | null>(null);
  const [researchBusy, setResearchBusy] = useState<"knowledge" | "pages" | null>(null);
  const [savedDecisionId, setSavedDecisionId] = useState<string | null>(null);
  const storedRaw = useSyncExternalStore(() => () => {}, readDecisionRaw, () => "");
  const [appliedStore, setAppliedStore] = useState("");
  if (storedRaw && storedRaw !== appliedStore) {
    setAppliedStore(storedRaw);
    const saved = parseRememberedDecision(storedRaw);
    if (saved) {
      setBrand(saved.brandId);
      setSource(saved.source);
      setExplore({ topics: saved.topics, source: "model" });
      setExploredFor(exploreKey(saved.brandId, saved.source));
      setPick(saved.pick);
      setSavedDecisionId(saved.decisionId);
      setProjectId(saved.projectId);
    }
  }
  const box = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const exploreReq = useRef(0);
  const brandName = brands.find((b) => b.id === brand)?.name ?? brand;

  const currentKey = useMemo(() => exploreKey(brand, source), [brand, source]);
  const exploreFresh = exploredFor === currentKey && explore !== null;
  const topicKey = exploreFresh && explore?.topics.length === 3 ? `${currentKey}|${explore.topics.join("\n")}` : null;
  const evalFresh = topicKey !== null && evalFor === topicKey && evaluation !== null;

  useEffect(() => {
    const close = (e: MouseEvent) => { if (pop.current && !pop.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  useEffect(() => {
    if (!projectId || !appliedStore) return;
    let gone = false;
    void fetch(`/api/projects/${projectId}/research`).then(async (r) => {
      if (gone || !r.ok) return;
      const both = (await r.json()) as { current: BriefView | null; draft: BriefView | null };
      setBrief(both.current);
      setDraft(both.draft);
    }).catch(() => undefined);
    return () => { gone = true; };
  }, [projectId, appliedStore]);

  function forgetDecision() {
    setSavedDecisionId(null);
    writeDecision(null);
  }

  function clearExplore() {
    exploreReq.current += 1;
    setExplore(null);
    setExploredFor(null);
    setPick(null);
    setEvaluation(null);
    setEvalFor(null);
    setOpenCriteria(false);
    setProjectId(null);
    setBrief(null);
    setDraft(null);
    forgetDecision();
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
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/projects/explore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idea: source, brandId: brand }) });
      const j = (await r.json().catch(() => ({}))) as ExploreResult & { error?: string };
      if (mine !== exploreReq.current) return;
      if (!r.ok) { setErr(j.error ?? "Could not explore topics."); return; }
      forgetDecision();
      setPick(null);
      setProjectId(null);
      setBrief(null);
      setDraft(null);
      setEvaluation(null);
      setEvalFor(null);
      setExplore(j);
      setExploredFor(key);
    } catch {
      if (mine === exploreReq.current) setErr("Could not explore topics.");
    } finally {
      if (mine === exploreReq.current) setBusy(false);
    }
  }

  function choose(index: number) {
    if (index === pick && savedDecisionId) return;
    setPick(index);
    forgetDecision();
    setProjectId(null);
    setBrief(null);
    setDraft(null);
  }

  function storeDecision(decisionId: string, nextProjectId: string | null) {
    if (pick === null || !explore || explore.topics.length !== 3) return;
    writeDecision({
      brandId: brand,
      source,
      topics: explore.topics,
      pick,
      decisionId,
      projectId: nextProjectId,
      solRecommendedId: evalFresh ? evaluation?.recommendedId ?? null : null,
    });
  }

  async function confirmTopic() {
    if (pick === null || !explore?.topics[pick]) return;
    const decisionId = savedDecisionId ?? crypto.randomUUID();
    setSavedDecisionId(decisionId);
    storeDecision(decisionId, projectId);
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/projects/confirm-topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: explore.topics[pick],
          brandId: brand,
          decisionId,
          displayName: explore.topics[pick].slice(0, 80),
          originalTopic: source,
          lunaTopics: explore.topics,
          solRecommendedId: evalFresh ? evaluation?.recommendedId ?? null : null,
        }),
      });
      const j = (await r.json()) as { id?: string; error?: string };
      if (!r.ok || !j.id) { setErr(j.error ?? "Could not save this topic."); return; }
      setProjectId(j.id);
      storeDecision(decisionId, j.id);
    } catch {
      setErr("Could not save this topic.");
    } finally {
      setBusy(false);
    }
  }

  async function researchTopic(external: boolean) {
    if (!projectId) return;
    setResearchBusy(external ? "pages" : "knowledge");
    setErr(null);
    try {
      const r = await fetch(`/api/projects/${projectId}/research`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ external }),
      });
      const j = (await r.json()) as { brief?: BriefView; error?: string };
      if (!r.ok || !j.brief) { setErr(j.error ?? "The brief did not finish."); return; }
      const saved = await fetch(`/api/projects/${projectId}/research`);
      const both = (await saved.json()) as { current: BriefView | null; draft: BriefView | null };
      setBrief(both.current);
      setDraft(both.draft);
    } catch {
      setErr("The brief did not finish.");
    } finally {
      setResearchBusy(null);
    }
  }

  async function runEval() {
    if (!exploreFresh || !explore || explore.topics.length !== 3 || !topicKey) return;
    const mine = exploreReq.current;
    const key = topicKey;
    setEvalBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/projects/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: source, brandId: brand, topics: explore.topics }),
      });
      const j = (await r.json().catch(() => ({}))) as EvalResult & { error?: string };
      if (mine !== exploreReq.current || key !== topicKey) return;
      if (!r.ok) { setErr(j.error ?? "Could not evaluate topics."); return; }
      setEvaluation(j);
      setEvalFor(key);
    } catch {
      if (mine === exploreReq.current) setErr("Could not evaluate topics.");
    } finally {
      if (mine === exploreReq.current) setEvalBusy(false);
    }
  }

  return (
    <div className="space-y-5">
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
          <button type="button" onClick={() => void runExplore()} disabled={busy} className="btn-primary h-9 px-3.5 text-sm hover:text-ink-950">
            {busy ? "Exploring…" : "Explore topics"}
          </button>
        </div>
      </section>

      {exploreFresh && explore ? (
        <section className="space-y-3" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Topic ideas{explore.source === "model" ? "" : explore.source === "off" ? " · model off" : " · not from the model"}
          </p>
          {explore.note ? <p className="text-sm text-amber-200/90">{explore.note}</p> : null}
          {explore.topics.length === 3 ? (
            <>
              <ol className="space-y-2">
                {explore.topics.map((topic, i) => {
                  const id = String(i + 1).padStart(2, "0") as "01" | "02" | "03";
                  const scored = evalFresh ? evaluation?.topics.find((t) => t.id === id) : undefined;
                  const recommended = evalFresh && evaluation?.recommendedId === id;
                  return (
                    <li key={`${i}-${topic.slice(0, 40)}`}>
                      <button
                        type="button"
                        onClick={() => choose(i)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-left text-sm leading-relaxed text-zinc-100 ${pick === i ? "border-brass-500 bg-brass-500/10" : recommended ? "border-brass-500/70" : "border-ink-700 hover:border-brass-500/60"}`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold tracking-wide text-brass-400">{id}</span>
                          {scored?.evaluated && scored.overall != null ? <span className="text-xs text-zinc-400">{scored.overall.toFixed(1)}{scored.eligible ? "" : " · not eligible"}{recommended ? " · recommended" : ""}</span> : null}
                        </span>
                        <span className="mt-1 block">{topic}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <button type="button" onClick={() => void runEval()} disabled={evalBusy} className="btn-secondary h-9 px-3 text-sm">
                {evalBusy ? "Evaluating…" : "Recommend best topic"}
              </button>
            </>
          ) : null}
          {evalFresh && evaluation ? (
            <div className="space-y-2 text-sm text-zinc-300">
              {evaluation.source === "model" ? (
                <>
                  <p>{evaluation.recommendedId ? `Recommended ${evaluation.recommendedId}.` : "No topic recommended."} {evaluation.explanation}</p>
                  <button type="button" onClick={() => setOpenCriteria((o) => !o)} className="text-xs text-brass-300">{openCriteria ? "Hide criteria" : "Show criteria"}</button>
                  {openCriteria ? (
                    <ul className="space-y-2 text-xs text-zinc-400">
                      {evaluation.topics.map((t) => (
                        <li key={t.id}>
                          <span className="text-zinc-200">{t.id}</span>
                          {t.evaluated && t.scores ? ` curiosity ${t.scores.curiosity} · audience ${t.scores.audience} · engagement ${t.scores.engagement} · novelty ${t.scores.novelty} · value ${t.scores.value} · brand ${t.scores.brand}` : " not evaluated"}
                          {t.assessment ? <span className="mt-0.5 block text-zinc-300">{t.assessment}</span> : null}
                          {t.credibilityNote ? <span className="mt-0.5 block">{t.credibilityNote}</span> : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </>
              ) : (
                <p>{evaluation.note ?? evaluation.explanation}</p>
              )}
            </div>
          ) : null}
          {pick !== null && explore.topics[pick] ? (
            <div className="space-y-2">
              <p className="text-sm text-emerald-300">Selected {String(pick + 1).padStart(2, "0")}. Confirming saves this decision and does not start a headline.</p>
              <button type="button" onClick={() => void confirmTopic()} disabled={busy} className="btn-primary h-9 px-3 text-sm">{projectId ? "Topic saved" : busy ? "Saving…" : "Confirm this topic"}</button>
              {projectId ? (
                <>
                  <button type="button" onClick={() => void researchTopic(false)} disabled={researchBusy !== null} className="btn-secondary ml-2 h-9 px-3 text-sm">{researchBusy === "knowledge" ? "Writing the brief…" : "Develop brief"}</button>
                  <button type="button" onClick={() => void researchTopic(true)} disabled={researchBusy !== null} className="ml-2 text-sm text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline">{researchBusy === "pages" ? "Reading pages…" : "Also read public pages"}</button>
                </>
              ) : null}
            </div>
          ) : null}
          {projectId ? <ResearchBrief projectId={projectId} brief={brief} draft={draft} onChange={(next) => { setBrief(next.current); setDraft(next.draft); }} /> : null}
        </section>
      ) : null}

      {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
    </div>
  );
}