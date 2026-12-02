"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Chip } from "@/components/ui";

export type ActorCardData = { id: string; name: string; portrait: string | null; sample: string | null; voice: { id: string; name: string } | null; status: "approved" | "pending" | "rejected" | "draft" | "stale"; angles: number; angleTotal: number; appearance: string; goodFor: string; tags: string[]; voiceRec: string | null };

const TONE = { approved: "ok", pending: "warn", rejected: "bad", draft: "muted", stale: "bad" } as const;
const LABEL = { approved: "✓ Master approved", pending: "Master to approve", rejected: "Master rejected", draft: "Draft", stale: "Master changed" } as const;

/** Actor tile: master portrait; the sample talking clip plays while the pointer is over it. */
export function ActorCard({ a, children, selected, badge }: { a: ActorCardData; children?: React.ReactNode; selected?: boolean; badge?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const play = () => { if (a.sample && video.current) { setPlaying(true); video.current.currentTime = 0; void video.current.play().catch(() => setPlaying(false)); } };
  const stop = () => { setPlaying(false); video.current?.pause(); };
  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl border bg-ink-900 transition ${selected ? "border-brass-400 ring-2 ring-brass-400/40" : "border-ink-700"}`}>
      <div className="relative aspect-[9/16] bg-ink-800" onMouseEnter={play} onMouseLeave={stop} onFocus={play} onBlur={stop} tabIndex={0}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {a.portrait ? <img src={a.portrait} alt={a.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-zinc-600">no portrait yet</div>}
        {a.sample ? <video ref={video} src={a.sample} preload="none" loop playsInline className={`absolute inset-0 h-full w-full object-cover transition-opacity ${playing ? "opacity-100" : "opacity-0"}`} /> : null}
        {a.sample && !playing ? <span className="absolute bottom-2 left-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] text-zinc-200">▶ hover to hear and see a sample</span> : null}
        {badge ? <span className="absolute left-2 top-2 rounded-md bg-brass-500 px-2 py-0.5 text-[11px] font-bold text-ink-950">{badge}</span> : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <Link href={`/actors/${a.id}`} className="text-sm font-semibold text-zinc-50 hover:text-brass-300">{a.name}</Link>
          {a.goodFor ? <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-brass-200"><b>Good for:</b> {a.goodFor}</p> : <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-zinc-500">{a.appearance || a.id}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip tone={TONE[a.status]}>{LABEL[a.status]}</Chip>
          <Chip tone={a.voice || a.voiceRec ? "info" : "muted"}>{a.voice ? `Voice: ${a.voice.name}` : a.voiceRec ? `Suggested voice: ${a.voiceRec}` : "No voice yet"}</Chip>
          <Chip tone={a.angles >= a.angleTotal ? "ok" : "muted"}>{a.angles}/{a.angleTotal} angles approved</Chip>
          {!a.sample ? <Chip>no sample clip</Chip> : null}
        </div>
        {a.tags.length ? <div className="flex flex-wrap gap-1">{a.tags.slice(0, 5).map((t) => <span key={t} className="rounded bg-ink-800 px-1.5 py-0.5 text-[10px] text-zinc-400">{t}</span>)}</div> : null}
        {children ? <div className="mt-auto flex flex-wrap gap-2 pt-1">{children}</div> : null}
      </div>
    </article>
  );
}

/** Tag filter for actor grids: "All" plus every tag in use. */
export function TagFilter({ actors, value, onChange }: { actors: ActorCardData[]; value: string; onChange: (t: string) => void }) {
  const tags = [...new Set(actors.flatMap((a) => a.tags))].sort();
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter actors by tag">
      {["", ...tags].map((t) => (
        <button key={t || "all"} type="button" onClick={() => onChange(t)} className={`rounded-full border px-2.5 py-1 text-xs ${value === t ? "border-brass-400 bg-brass-500/15 text-brass-200" : "border-ink-700 text-zinc-400 hover:text-zinc-200"}`}>{t || `All (${actors.length})`}</button>
      ))}
    </div>
  );
}

/** Actor library grid with the tag filter. */
export function ActorLibraryGrid({ actors }: { actors: ActorCardData[] }) {
  const [tag, setTag] = useState("");
  const shown = tag ? actors.filter((a) => a.tags.includes(tag)) : actors;
  return (
    <div className="space-y-4">
      <TagFilter actors={actors} value={tag} onChange={setTag} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">{shown.map((a) => <ActorCard key={a.id} a={a}><Link href={`/actors/${a.id}`} className="btn-secondary px-3 py-1.5 text-xs">Open reference set</Link></ActorCard>)}</div>
    </div>
  );
}
