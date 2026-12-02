"use client";

import { useState } from "react";
import { usePost, useReviewer } from "./use-post";

/** Reviewer + notes + one action (e.g. request regeneration of a single scene). */
export function RequestForm({ endpoint, label, hint }: { endpoint: string; label: string; hint?: string }) {
  const { post, busy, error } = usePost();
  const [by, setBy] = useReviewer();
  const [notes, setNotes] = useState("");
  return (
    <section className="space-y-2 text-sm">
      {hint ? <p className="text-xs text-zinc-500">{hint}</p> : null}
      <input className="w-full bg-ink-800 rounded px-2 py-1" placeholder="Reviewer (required)" value={by} onChange={(e) => setBy(e.target.value)} />
      <textarea className="w-full bg-ink-800 rounded px-2 py-1" placeholder="What should change?" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {error ? <p className="text-red-400">{error}</p> : null}
      <button disabled={busy || !by.trim()} onClick={() => post(endpoint, { by, notes })} className="rounded border border-brass-500 px-3 py-1 text-brass-400 disabled:opacity-50">{label}</button>
    </section>
  );
}
