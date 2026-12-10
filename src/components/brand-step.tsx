"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BrandProfile } from "@/lib/brands/brands";

/** Brand step: pick the brand; its profile (rules, tone, CTA) is shown and flows into every prompt. */
export function BrandStep({ projectId, current, profiles }: { projectId: string; current: string | null; profiles: BrandProfile[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const chosen = profiles.find((p) => p.id === current) ?? null;
  async function pick(id: string) {
    setBusy(true);
    setErr("");
    const r = await fetch(`/api/projects/${projectId}/brand`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ brandId: id }) });
    setBusy(false);
    if (!r.ok) setErr(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Could not save.");
    router.refresh();
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {profiles.map((p) => (
          <button key={p.id} type="button" disabled={busy} onClick={() => pick(p.id)} className={`rounded-full border px-4 py-1.5 text-sm ${p.id === current ? "border-brass-400 bg-brass-500/15 text-brass-200" : "border-ink-600 text-zinc-300 hover:border-brass-500"}`}>
            {p.name}{p.status === "draft" ? <span className="ml-1.5 text-[10px] uppercase text-amber-300">draft</span> : null}
          </button>
        ))}
        <Link href="/business-profiles" className="btn-ghost text-xs">+ Add or edit business profiles</Link>
      </div>
      {err ? <p className="text-xs text-red-300">{err}</p> : null}
      {chosen ? (
        <div className="panel space-y-2 p-4 text-sm text-zinc-300" data-testid="brand-summary">
          <p className="flex items-center gap-2"><b className="text-zinc-50">{chosen.name}</b> <span className={`rounded px-2 py-0.5 text-xs ${chosen.status === "confirmed" ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>{chosen.status === "confirmed" ? "Confirmed" : "Draft, please confirm"}</span> <Link href={`/business-profiles?id=${chosen.id}`} className="ml-auto text-xs text-brass-300">Edit profile →</Link></p>
          {chosen.whatItIs ? <p><span className="text-zinc-500">What it is:</span> {chosen.whatItIs}</p> : null}
          {chosen.audience ? <p><span className="text-zinc-500">Audience:</span> {chosen.audience}</p> : null}
          {chosen.tone ? <p><span className="text-zinc-500">Tone:</span> {chosen.tone}</p> : null}
          {chosen.doRules.length ? <p><span className="text-zinc-500">Do:</span> {chosen.doRules.join(" · ")}</p> : null}
          {chosen.dontRules.length ? <p><span className="text-zinc-500">Don&apos;t:</span> {chosen.dontRules.join(" · ")}</p> : null}
          {chosen.cta ? <p><span className="text-zinc-500">Call to action:</span> “{chosen.cta}”</p> : null}
          <p className="text-xs text-zinc-500">These rules go into the story writer, the topic ideas and every shot prompt automatically.</p>
        </div>
      ) : <p className="text-sm text-zinc-400">Pick the brand this video is for.</p>}
    </div>
  );
}
