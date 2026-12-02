"use client";

import { useState } from "react";
import { usePost, useReviewer } from "./use-post";

type OwnerValue = "pass" | "fail" | "not_measured";
export type CheckState = Record<string, { status: string } | undefined>;

/**
 * The one owner-review form for every stage (scene, clip, final production).
 * Posts {decision, by, notes, checks} to the stage's existing review endpoint;
 * the server enforces all approval rules. Optional promote endpoint for
 * experimental assets (same body, no decision).
 */
export function ReviewPanel(props: {
  title?: string;
  endpoint: string;
  ownerChecks: readonly string[];
  measuredChecks?: readonly string[];
  current: CheckState;
  notes?: string;
  experimental?: boolean;
  promoteEndpoint?: string;
  extra?: Array<{ label: string; endpoint: string }>;
}) {
  const { post, busy, error } = usePost();
  const [by, setBy] = useReviewer();
  const [values, setValues] = useState<Record<string, OwnerValue>>({});
  const [notes, setNotes] = useState(props.notes ?? "");
  const decide = (decision: "approve" | "reject") => post(props.endpoint, { decision, by, notes, checks: values });

  return (
    <section className="space-y-2 text-sm">
      <p className="text-zinc-500">{props.title ?? "Owner review"}</p>
      <ul className="space-y-1">
        {props.ownerChecks.map((c) => (
          <li key={c} className="flex items-center justify-between gap-2">
            <span className="text-zinc-300">{c}</span>
            <select
              aria-label={c}
              className="bg-ink-800 rounded px-2 py-0.5"
              value={values[c] ?? (props.current[c]?.status === "pending" ? "" : props.current[c]?.status ?? "")}
              onChange={(e) => setValues({ ...values, [c]: e.target.value as OwnerValue })}
            >
              <option value="">pending</option>
              <option value="pass">pass</option>
              <option value="fail">fail</option>
              <option value="not_measured">not measured</option>
            </select>
          </li>
        ))}
        {(props.measuredChecks ?? []).map((c) => (
          <li key={c} className="flex items-center justify-between gap-2">
            <span className="text-zinc-300">{c}</span>
            <span className="text-zinc-500">{props.current[c]?.status ?? "pending"} (measured)</span>
          </li>
        ))}
      </ul>
      <input className="w-full bg-ink-800 rounded px-2 py-1" placeholder="Reviewer (required)" value={by} onChange={(e) => setBy(e.target.value)} />
      <textarea className="w-full bg-ink-800 rounded px-2 py-1" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {error ? <p className="text-red-400 whitespace-pre-wrap">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        {props.experimental ? (
          <span className="rounded border border-amber-700 px-2 py-1 text-amber-300">Experimental: cannot be approved</span>
        ) : (
          <button disabled={busy || !by.trim()} onClick={() => decide("approve")} className="rounded bg-emerald-600 px-3 py-1 text-ink-950 disabled:opacity-50">Approve</button>
        )}
        <button disabled={busy || !by.trim()} onClick={() => decide("reject")} className="rounded bg-red-600 px-3 py-1 text-ink-950 disabled:opacity-50">Reject</button>
        {props.experimental && props.promoteEndpoint ? (
          <button disabled={busy || !by.trim()} onClick={() => post(props.promoteEndpoint!, { by, notes, checks: values })} className="rounded border border-emerald-600 px-3 py-1 text-emerald-300 disabled:opacity-50">
            Promote to production
          </button>
        ) : null}
        {(props.extra ?? []).map((x) => (
          <button key={x.endpoint} disabled={busy} onClick={() => post(x.endpoint)} className="rounded border border-ink-700 px-3 py-1 text-zinc-300 disabled:opacity-50">{x.label}</button>
        ))}
      </div>
    </section>
  );
}
