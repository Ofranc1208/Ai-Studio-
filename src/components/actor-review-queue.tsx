"use client";

import { useMemo, useState } from "react";
import { useReviewer } from "@/components/review/use-post";
import { withWidth } from "@/lib/media/width";
import type { ReviewItem } from "@/lib/actors/review";

const GROUP_LABEL: Record<string, string> = { master: "Master portraits", angle: "Angles", expression: "Expressions", performance: "Poses", interaction: "Object holds", outfit: "Fitted looks", detail: "Three-quarter back", sample: "Talking samples", voice: "Voices" };
const PAGE = 48;

/** Fast approve and reject for the whole actor library, one card per file. Decided cards leave the list. */
export function ReviewQueue({ items }: { items: ReviewItem[] }) {
  const [by, setBy] = useReviewer();
  const [group, setGroup] = useState("all");
  const [actor, setActor] = useState("all");
  const [reason, setReason] = useState("all");
  const [page, setPage] = useState(0);
  const [done, setDone] = useState<Record<string, "approve" | "reject">>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const groups = useMemo(() => [...new Set(items.map((i) => i.group))], [items]);
  const actors = useMemo(() => [...new Map(items.map((i) => [i.actorId, i.actorName])).entries()], [items]);
  const visible = items.filter((i) => !done[i.key] && (group === "all" || i.group === group) && (actor === "all" || i.actorId === actor) && (reason === "all" || (reason === "delegated" ? i.authority === "delegated" : reason === "automated" ? i.authority === "automated" : i.status === reason)));
  const shown = visible.slice(page * PAGE, page * PAGE + PAGE);

  async function act(item: ReviewItem, decision: "approve" | "reject") {
    setBusy(item.key);
    setError(null);
    const res = await fetch("/api/actors/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actorId: item.actorId, target: item.target, decision, by }) });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    if (!res.ok) setError(`${item.actorName}, ${item.label}: ${json.error ?? res.status}`);
    else setDone((d) => ({ ...d, [item.key]: decision }));
  }

  const decided = Object.values(done);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <input aria-label="Reviewer" className="w-40 rounded border border-ink-700 bg-ink-900 px-2 py-1" placeholder="Your name" value={by} onChange={(e) => setBy(e.target.value)} />
        <select aria-label="Kind" className="rounded border border-ink-700 bg-ink-900 px-2 py-1" value={group} onChange={(e) => { setGroup(e.target.value); setPage(0); }}>
          <option value="all">All kinds ({items.length})</option>
          {groups.map((g) => <option key={g} value={g}>{GROUP_LABEL[g] ?? g} ({items.filter((i) => i.group === g).length})</option>)}
        </select>
        <select aria-label="Actor" className="rounded border border-ink-700 bg-ink-900 px-2 py-1" value={actor} onChange={(e) => { setActor(e.target.value); setPage(0); }}>
          <option value="all">All actors</option>
          {actors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select aria-label="Why it is here" className="rounded border border-ink-700 bg-ink-900 px-2 py-1" value={reason} onChange={(e) => { setReason(e.target.value); setPage(0); }}>
          <option value="all">Any reason</option>
          <option value="pending_review">Never reviewed</option>
          <option value="invalidated">Changed since approval</option>
          <option value="delegated">Decided by a delegated agent</option>
          <option value="automated">Only an automated check</option>
        </select>
        <span className="text-zinc-400">{visible.length} to review · {decided.filter((d) => d === "approve").length} approved, {decided.filter((d) => d === "reject").length} rejected this visit</span>
      </div>
      {!by.trim() ? <p className="text-sm text-amber-300">Type your name first: every decision records who made it.</p> : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      {shown.length === 0 ? <p className="text-sm text-zinc-500">Nothing left to review here.</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {shown.map((i) => (
            <li key={i.key} className="flex flex-col overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
              <Media item={i} />
              <div className="flex flex-1 flex-col gap-1 p-2 text-xs">
                <p className="font-semibold text-zinc-100">{i.actorName}</p>
                <p className="text-zinc-300">{i.label}</p>
                <p className="text-zinc-500">{i.reason}</p>
                {i.limitation ? <p className="text-amber-300">Known limitation: {i.limitation}</p> : null}
                <div className="mt-auto flex gap-1 pt-1">
                  <button disabled={!by.trim() || busy === i.key} onClick={() => act(i, "approve")} className="flex-1 rounded bg-emerald-600 px-2 py-1 text-ink-950 disabled:opacity-50">Approve</button>
                  <button disabled={!by.trim() || busy === i.key} onClick={() => act(i, "reject")} className="flex-1 rounded bg-red-600 px-2 py-1 text-ink-950 disabled:opacity-50">Reject</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {visible.length > PAGE ? (
        <div className="flex items-center gap-2 text-sm">
          <button className="btn-secondary px-3 py-1" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="text-zinc-400">Page {page + 1} of {Math.ceil(visible.length / PAGE)}</span>
          <button className="btn-secondary px-3 py-1" disabled={(page + 1) * PAGE >= visible.length} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      ) : null}
    </div>
  );
}

function Media({ item }: { item: ReviewItem }) {
  const m = item.media;
  if (!m) return <div className="aspect-[9/16] bg-ink-800" />;
  if (m.type === "video") return <video src={m.src} controls preload="metadata" playsInline className="aspect-[9/16] w-full bg-black object-cover" />;
  if (m.type === "audio") return <div className="flex aspect-[9/16] items-center bg-ink-800 p-2"><audio src={m.src} controls preload="none" className="w-full" /></div>;
  return (
    <a href={m.src} target="_blank" rel="noreferrer" className="block aspect-[9/16] bg-ink-800">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={withWidth(m.src, 360) ?? m.src} alt={`${item.actorName}, ${item.label}`} loading="lazy" className="h-full w-full object-cover" />
    </a>
  );
}
