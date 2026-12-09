"use client";

import { useState, type FormEvent } from "react";

export function LookRequest({ actors, outfits }: { actors: { id: string; name: string }[]; outfits: { id: string; name: string }[] }) {
  const [actorId, setActorId] = useState(actors[0]?.id ?? "");
  const [outfitId, setOutfitId] = useState(outfits[0]?.id ?? "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/wardrobe/looks", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ actorId, outfitId }) });
      const body = await res.json() as { error?: string; skipped?: boolean; reason?: string };
      if (!res.ok) setMessage(body.error ?? "The look was not made.");
      else if (body.skipped) setMessage(body.reason === "current" ? "That look already matches this actor and outfit, so it was reused." : "A look is already saved for this pair and was left as it is.");
      else setMessage("The look is saved and pending review. Open the actor page to see it.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The look was not made.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel flex flex-wrap items-end gap-3 p-4">
      <label className="text-sm text-zinc-300">Actor
        <select value={actorId} onChange={(e) => setActorId(e.target.value)} className="mt-1 block rounded-lg border border-ink-600 bg-ink-900 px-2 py-1.5 text-zinc-100">
          {actors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
      <label className="text-sm text-zinc-300">Outfit
        <select value={outfitId} onChange={(e) => setOutfitId(e.target.value)} className="mt-1 block rounded-lg border border-ink-600 bg-ink-900 px-2 py-1.5 text-zinc-100">
          {outfits.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <button type="submit" disabled={busy || !actorId || !outfitId} className="btn-primary px-3 py-1.5 text-sm disabled:opacity-50">{busy ? "Working" : "Make look"}</button>
      {message ? <p className="text-sm text-zinc-300">{message}</p> : null}
    </form>
  );
}
