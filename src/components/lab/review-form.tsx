"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AUTOMATED_CHECKS, QUALITY_CHECK_IDS, type Quality, type QualityCheckId } from "@/lib/quality/schema";

type OwnerValue = "pass" | "fail" | "not_measured";

export function LabReviewForm({ id, checks, production }: { id: string; checks: Quality["checks"]; production: Quality["production"] }) {
  const router = useRouter();
  const ownerChecks = QUALITY_CHECK_IDS.filter((c) => !AUTOMATED_CHECKS.includes(c));
  const [values, setValues] = useState<Partial<Record<QualityCheckId, OwnerValue>>>({});
  const [by, setBy] = useState("");
  const [notes, setNotes] = useState(production.notes);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function post(path: string, body?: unknown) {
    setBusy(true);
    setError(null);
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) setError(json.error ?? "Request failed.");
    else router.refresh();
  }

  return (
    <section className="space-y-2">
      <p className="text-zinc-500">Owner review</p>
      <ul className="space-y-1">
        {QUALITY_CHECK_IDS.map((c) => (
          <li key={c} className="flex items-center justify-between gap-2">
            <span className="text-zinc-300">{c}</span>
            {ownerChecks.includes(c) ? (
              <select
                className="bg-ink-800 rounded px-2 py-0.5"
                value={values[c] ?? (checks[c]?.status === "pending" ? "" : checks[c]?.status)}
                onChange={(e) => setValues({ ...values, [c]: e.target.value as OwnerValue })}
              >
                <option value="">pending</option>
                <option value="pass">pass</option>
                <option value="fail">fail</option>
                <option value="not_measured">not measured</option>
              </select>
            ) : (
              <span className="text-zinc-500">{checks[c]?.status} (measured)</span>
            )}
          </li>
        ))}
      </ul>
      <input className="w-full bg-ink-800 rounded px-2 py-1" placeholder="Reviewer" value={by} onChange={(e) => setBy(e.target.value)} />
      <textarea className="w-full bg-ink-800 rounded px-2 py-1" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {error ? <p className="text-red-400">{error}</p> : null}
      <div className="flex gap-2">
        <button disabled={busy || !by} onClick={() => post(`/api/ugc/${id}/review`, { decision: "approve", by, notes, checks: values })} className="rounded bg-emerald-600 px-3 py-1 text-ink-950 disabled:opacity-50">Approve</button>
        <button disabled={busy || !by} onClick={() => post(`/api/ugc/${id}/review`, { decision: "reject", by, notes, checks: values })} className="rounded bg-red-600 px-3 py-1 text-ink-950 disabled:opacity-50">Reject</button>
        <button disabled={busy} onClick={() => post(`/api/ugc/${id}/validate`)} className="rounded border border-ink-700 px-3 py-1 text-zinc-300 disabled:opacity-50">Re-run technical validation</button>
      </div>
    </section>
  );
}
