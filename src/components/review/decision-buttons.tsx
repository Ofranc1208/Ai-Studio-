"use client";

import { usePost, useReviewer } from "./use-post";

/** Approve/reject with reviewer name, for single-file decisions (e.g. a dialogue take). */
export function DecisionButtons({ endpoint, body = (d) => ({ decision: d }) }: { endpoint: string; body?: (d: "approve" | "reject") => Record<string, unknown> }) {
  const { post, busy, error } = usePost();
  const [by, setBy] = useReviewer();
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <input className="w-40 bg-ink-800 rounded px-2 py-1" placeholder="Reviewer" value={by} onChange={(e) => setBy(e.target.value)} />
      <button disabled={busy || !by.trim()} onClick={() => post(endpoint, { ...body("approve"), by })} className="rounded bg-emerald-600 px-3 py-1 text-ink-950 disabled:opacity-50">Approve</button>
      <button disabled={busy || !by.trim()} onClick={() => post(endpoint, { ...body("reject"), by })} className="rounded bg-red-600 px-3 py-1 text-ink-950 disabled:opacity-50">Reject</button>
      {error ? <p className="w-full text-red-400">{error}</p> : null}
    </div>
  );
}
