"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Actor } from "@/lib/actors/schema";
import { useReviewer } from "@/components/review/use-post";

/** `effectiveStatus` is the live approval (a changed portrait reads as invalidated even if stored as approved). */
export function ActorActions({ actor, effectiveStatus }: { actor: Actor; effectiveStatus: string }) {
  const router = useRouter();
  const [by, setBy] = useReviewer();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [prompt, setPrompt] = useState(actor.identity.promptIdentity);

  async function generate() {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/actors/${actor.id}/generate-portrait`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    const data = (await res.json()) as { error?: string };
    setPending(false);
    if (!res.ok) {
      setError(data.error ?? "Generation failed.");
      return;
    }
    router.refresh();
  }

  async function decide(decision: "approve" | "reject") {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/actors/${actor.id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, by }),
    });
    const data = (await res.json()) as { error?: string };
    setPending(false);
    if (!res.ok) {
      setError(data.error ?? "Could not record the decision.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-3 rounded-xl border border-ink-700 bg-ink-900 p-4">
      <label className="block text-sm text-zinc-300">
        Portrait prompt
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={5}
          className="mt-1 w-full rounded-md border border-ink-700 bg-ink-800 px-3 py-2 text-sm"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={generate}
          disabled={pending}
          className="rounded-md bg-brass-500 px-3 py-2 text-sm text-ink-950 disabled:opacity-60"
        >
          {pending ? "Working…" : "Generate Z-Image portrait"}
        </button>
        {effectiveStatus !== "approved" || actor.approval.authority !== "owner" ? (
          <>
            <input
              value={by}
              onChange={(e) => setBy(e.target.value)}
              placeholder="Reviewer"
              className="w-36 rounded-md border border-ink-700 bg-ink-800 px-2 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => decide("approve")}
              disabled={pending || !by.trim()}
              className="rounded-md border border-emerald-700 px-3 py-2 text-sm text-emerald-300"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => decide("reject")}
              disabled={pending || !by.trim()}
              className="rounded-md border border-red-800 px-3 py-2 text-sm text-red-300"
            >
              Reject
            </button>
          </>
        ) : null}
      </div>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </div>
  );
}
