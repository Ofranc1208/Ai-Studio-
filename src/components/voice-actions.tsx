"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useReviewer } from "@/components/review/use-post";

export function VoiceActions({ id, defaultInstruct, canGenerate = true }: { id: string; defaultInstruct: string; canGenerate?: boolean }) {
  const router = useRouter();
  const [by, setBy] = useReviewer();
  const [text, setText] = useState("");
  const [instruct, setInstruct] = useState(defaultInstruct);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function generate() {
    setError(null);
    setPending(true);
    const res = await fetch(`/api/voices/${id}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, instruct }),
    });
    const body = await res.json();
    setPending(false);
    if (!res.ok) {
      setError(body.error ?? "Generation failed.");
      return;
    }
    setText("");
    router.refresh();
  }

  async function setApproval(status: "approved" | "rejected") {
    setError(null);
    const res = await fetch(`/api/voices/${id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision: status === "approved" ? "approve" : "reject", by }),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? "Could not update approval.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-4 text-sm">
      {canGenerate ? (
        <>
      <label className="block space-y-1">
        <span className="text-zinc-400">Script</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className="w-full rounded-md border border-ink-700 bg-ink-950 px-3 py-2" />
      </label>
      <label className="block space-y-1">
        <span className="text-zinc-400">Speaking characteristics</span>
        <textarea value={instruct} onChange={(e) => setInstruct(e.target.value)} rows={3} className="w-full rounded-md border border-ink-700 bg-ink-950 px-3 py-2" />
      </label>
        </>
      ) : (
        <p className="text-zinc-500">Import-only profile: add takes as WAV files via POST /api/voices/{id}/import.</p>
      )}
      {error ? <p className="text-red-400 whitespace-pre-wrap">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        {canGenerate ? <button onClick={generate} disabled={pending || !text.trim()} className="rounded-md bg-brass-500 px-3 py-2 text-ink-950 disabled:opacity-50">
          {pending ? "Generating… first run can take a few minutes" : "Generate speech"}
        </button> : null}
        <input value={by} onChange={(e) => setBy(e.target.value)} placeholder="Reviewer" className="w-36 rounded-md border border-ink-700 bg-ink-950 px-2 py-2" />
        <button onClick={() => setApproval("approved")} disabled={!by.trim()} className="rounded-md border border-ink-600 px-3 py-2 text-zinc-200">
          Approve profile
        </button>
        <button onClick={() => setApproval("rejected")} disabled={!by.trim()} className="rounded-md border border-ink-600 px-3 py-2 text-zinc-200">
          Reject profile
        </button>
      </div>
    </div>
  );
}
