"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SavedStory } from "@/lib/stories/schema";
import type { StoryListItem } from "@/lib/stories/store";
import { Chip } from "../ui";
import { EvalDetail } from "./eval-detail";

const STAGE_LABEL: Record<SavedStory["stage"], string> = {
  story: "Story",
  brief: "Master Brief",
  content: "Content",
  review: "Review",
};

export function StoryLibrary({
  open,
  brands,
  brandFilter,
  onBrandFilter,
  onClose,
  onOpen,
  activeId,
}: {
  open: boolean;
  brands: { id: string; name: string }[];
  brandFilter: string;
  onBrandFilter: (id: string) => void;
  onClose: () => void;
  onOpen: (id: string) => void;
  activeId: string | null;
}) {
  const [rows, setRows] = useState<StoryListItem[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [inspect, setInspect] = useState<SavedStory | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const load = useCallback(async () => {
    setBusy(true);
    setErr(null);
    try {
      const q = new URLSearchParams({ importGodnose: "1" });
      if (brandFilter) q.set("brandId", brandFilter);
      const r = await fetch(`/api/stories?${q}`);
      const j = (await r.json()) as { stories?: StoryListItem[]; error?: string };
      if (!r.ok) { setErr(j.error ?? "Could not load stories."); return; }
      setRows(j.stories ?? []);
    } catch {
      setErr("Could not load stories.");
    } finally {
      setBusy(false);
    }
  }, [brandFilter]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(t);
  }, [open, load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => row.label.toLowerCase().includes(q) || row.id.includes(q));
  }, [rows, search]);

  async function inspectStory(id: string) {
    const r = await fetch(`/api/stories/${id}`);
    const j = (await r.json()) as { story?: SavedStory; error?: string };
    if (!r.ok || !j.story) { setErr(j.error ?? "Could not load story."); return; }
    setInspect(j.story);
  }

  async function removeStory() {
    if (!deleteId || deleteConfirm !== deleteId) return;
    const r = await fetch(`/api/stories/${deleteId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmId: deleteId }),
    });
    const j = (await r.json()) as { error?: string };
    if (!r.ok) { setErr(j.error ?? "Could not delete."); return; }
    setDeleteId(null);
    setDeleteConfirm("");
    setInspect(null);
    await load();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-16" role="dialog" aria-modal aria-labelledby="story-library-title">
      <div className="panel flex max-h-[min(36rem,calc(100vh-6rem))] w-full max-w-2xl flex-col overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700/80 px-4 py-3">
          <h2 id="story-library-title" className="text-lg font-semibold text-zinc-50">Story library</h2>
          <button type="button" onClick={onClose} className="btn-secondary h-8 px-3 text-xs">Close</button>
        </header>
        <div className="flex flex-wrap gap-2 border-b border-ink-700/80 px-4 py-2">
          <input
            type="search"
            placeholder="Search title or id…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-w-[12rem] flex-1 rounded border border-ink-600 bg-ink-900 px-2 py-1.5 text-sm text-zinc-100"
          />
          <select
            value={brandFilter}
            onChange={(e) => onBrandFilter(e.target.value)}
            className="rounded border border-ink-600 bg-ink-900 px-2 py-1.5 text-sm text-zinc-100"
          >
            <option value="">All companies</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {busy ? <p className="text-sm text-zinc-500">Loading…</p> : null}
          {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
          {!busy && filtered.length === 0 ? <p className="text-sm text-zinc-500">No saved stories match.</p> : null}
          <ul className="space-y-2">
            {filtered.map((row) => (
              <li key={row.id} className={`rounded-lg border px-3 py-2 ${activeId === row.id ? "border-brass-500/60 bg-brass-500/5" : "border-ink-700 bg-ink-900/40"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-zinc-100">{row.label}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {brands.find((b) => b.id === row.brandId)?.name ?? row.brandId}
                      {" · "}
                      {STAGE_LABEL[row.stage]}
                      {row.topOverall != null ? ` · ${row.topOverall.toFixed(0)}` : ""}
                      {" · "}
                      {new Date(row.updatedAt).toLocaleString()}
                    </p>
                  </div>
                  <span className="flex flex-wrap gap-1">
                    {activeId === row.id ? <Chip tone="brass">Open now</Chip> : null}
                    <button type="button" onClick={() => onOpen(row.id)} className="btn-primary h-8 px-3 text-xs">Open</button>
                    <button type="button" onClick={() => void inspectStory(row.id)} className="btn-secondary h-8 px-3 text-xs">Evaluation</button>
                    <button type="button" onClick={() => { setDeleteId(row.id); setDeleteConfirm(""); }} className="h-8 px-3 text-xs text-red-300 hover:underline">Delete</button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {inspect ? (
            <div className="mt-4 space-y-2 border-t border-ink-700/80 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Evaluation — {inspect.label.slice(0, 60)}</p>
              {inspect.ledgerRefs.evaluateAt ? (
                <p className="text-xs text-zinc-500">Ledger evaluate row: {inspect.ledgerRefs.evaluateAt}</p>
              ) : null}
              {inspect.evaluation ? (
                <EvalDetail topic={inspect.evaluation.topics.find((t) => t.id === (inspect.solRecommendedId ?? "01"))} />
              ) : (
                <p className="text-sm text-zinc-500">No evaluation saved.</p>
              )}
            </div>
          ) : null}
          {deleteId ? (
            <div className="mt-4 space-y-2 rounded border border-red-500/40 bg-red-500/5 p-3">
              <p className="text-sm text-zinc-200">
                Delete story <span className="font-mono text-red-300">{deleteId}</span>? This removes only the Story Library folder. It does not delete a confirmed production project or ledger evidence.
              </p>
              <input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="Type story id to confirm"
                className="w-full rounded border border-ink-600 bg-ink-900 px-2 py-1.5 text-sm"
              />
              <div className="flex gap-2">
                <button type="button" onClick={() => void removeStory()} disabled={deleteConfirm !== deleteId} className="btn-secondary h-8 px-3 text-xs text-red-300">Delete permanently</button>
                <button type="button" onClick={() => setDeleteId(null)} className="btn-secondary h-8 px-3 text-xs">Cancel</button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}