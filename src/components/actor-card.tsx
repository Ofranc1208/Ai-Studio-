"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { MediaPicker, type PickerItem, type PickerTab } from "@/components/media-picker";
import { Chip } from "@/components/ui";

export type ActorLook = { angle: string; label: string; src: string; approved: boolean; stale: boolean };
export type ActorCardData = {
  id: string;
  name: string;
  portrait: string | null;
  sample: string | null;
  voice: { id: string; name: string } | null;
  status: "approved" | "pending" | "rejected" | "draft" | "stale";
  angles: number;
  angleTotal: number;
  appearance: string;
  goodFor: string;
  tags: string[];
  voiceRec: string | null;
  voiceStyle: string;
  bio: string;
  vibe: string;
  bestFormats: string[];
  ageRange: string;
  gender: string;
  ethnicity: string;
  looks: ActorLook[];
};

const TONE = { approved: "ok", pending: "warn", rejected: "bad", draft: "muted", stale: "bad" } as const;
const LABEL = { approved: "✓ Master approved", pending: "Master to approve", rejected: "Master rejected", draft: "Draft", stale: "Master changed" } as const;

/** "late 20s" → "20s"; "mid 60s" → "60s+"; used by the Age filter. */
export function ageBucket(range: string): string {
  const n = Number(/(\d{2})/.exec(range)?.[1]);
  if (!n) return "";
  return n >= 60 ? "60s+" : `${Math.floor(n / 10) * 10}s`;
}

export const ACTOR_FACETS = [
  { key: "gender", label: "Gender" },
  { key: "age", label: "Age", order: ["20s", "30s", "40s", "50s", "60s+"] },
  { key: "look", label: "Look" },
  { key: "useCase", label: "Use case" },
  { key: "format", label: "Format" },
];

export function actorPickerItem(a: ActorCardData): PickerItem {
  const gender = /woman|female/i.test(a.gender) ? "Women" : /man|male/i.test(a.gender) ? "Men" : a.gender ? "Other" : "";
  return {
    id: a.id,
    name: a.name,
    thumb: a.portrait,
    preview: a.sample,
    meta: [a.ageRange, a.vibe].filter(Boolean).join(" · ") || a.goodFor,
    facets: { gender, age: ageBucket(a.ageRange), look: a.ethnicity, useCase: a.tags.join(" | "), format: a.bestFormats.join(" | ") },
    search: [a.goodFor, a.vibe, a.bio, a.ethnicity, a.ageRange, a.voiceRec ?? "", ...a.tags, ...a.bestFormats].join(" "),
  };
}

/** The right-hand panel for one actor: talking sample, profile, voice and every reference angle ("looks"). */
export function ActorDetail({ a, children }: { a: ActorCardData; children?: ReactNode }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="mx-auto aspect-[9/16] w-full max-w-[240px] overflow-hidden rounded-xl border border-ink-700 bg-ink-800">
        {a.sample ? (
          <video key={a.sample} src={a.sample} poster={a.portrait ?? undefined} controls playsInline preload="metadata" className="h-full w-full object-cover" />
        ) : a.portrait ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.portrait} alt={a.name} className="h-full w-full object-cover" />
        ) : null}
      </div>
      <div>
        <Link href={`/actors/${a.id}`} className="text-base font-semibold text-zinc-50 hover:text-brass-300">{a.name}</Link>
        <p className="text-xs text-zinc-400">{[a.ageRange, a.ethnicity, a.vibe].filter(Boolean).join(" · ")}</p>
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
      <ActorProfile a={a} />
      {a.looks.length ? (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">Looks ({a.looks.length}/{a.angleTotal} angles)</p>
          <div className="grid grid-cols-4 gap-1.5">
            {a.looks.map((l) => (
              <a key={l.angle} href={l.src} target="_blank" rel="noreferrer" title={`${l.label}${l.approved ? " (approved)" : l.stale ? " (made from an older master)" : " (not approved yet)"}`} className={`relative aspect-[9/16] overflow-hidden rounded-md border ${l.approved ? "border-emerald-500/60" : "border-ink-700"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.src} alt={l.label} loading="lazy" className={`h-full w-full object-cover ${l.stale ? "opacity-40" : ""}`} />
                {l.approved ? <span className="absolute right-0.5 top-0.5 text-[10px] text-emerald-300">✓</span> : null}
              </a>
            ))}
          </div>
        </div>
      ) : <p className="text-xs text-zinc-500">No reference angles yet.</p>}
      <div className="flex flex-wrap gap-1.5">
        <Chip tone={TONE[a.status]}>{LABEL[a.status]}</Chip>
        <Chip tone={a.angles >= a.angleTotal ? "ok" : "muted"}>{a.angles}/{a.angleTotal} angles approved</Chip>
        {!a.sample ? <Chip>no sample clip yet</Chip> : null}
      </div>
    </div>
  );
}

/** Bio, vibe, good for, best formats and voice: the casting profile. */
export function ActorProfile({ a }: { a: Pick<ActorCardData, "bio" | "goodFor" | "bestFormats" | "voice" | "voiceRec" | "voiceStyle" | "tags"> }) {
  return (
    <dl className="space-y-2 text-sm">
      {a.bio ? <p className="leading-6 text-zinc-300">{a.bio}</p> : null}
      <Row label="Good for">{a.goodFor || <span className="text-zinc-500">not set</span>}</Row>
      {a.bestFormats.length ? <Row label="Best formats">{a.bestFormats.join(" · ")}</Row> : null}
      <Row label="Voice">{a.voice ? <Link href={`/voices/${a.voice.id}`} className="underline">{a.voice.name}</Link> : a.voiceRec ?? <span className="text-zinc-500">none yet</span>}{a.voiceStyle ? <span className="block text-xs text-zinc-500">{a.voiceStyle}</span> : null}</Row>
      {a.tags.length ? <div className="flex flex-wrap gap-1">{a.tags.map((t) => <span key={t} className="rounded bg-ink-800 px-1.5 py-0.5 text-[10px] text-zinc-400">{t}</span>)}</div> : null}
    </dl>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</dt><dd className="text-zinc-200">{children}</dd></div>;
}

/** Actor library: the same picker as the Cast step, in browse mode. */
export function ActorLibraryGrid({ actors }: { actors: ActorCardData[] }) {
  const byId = new Map(actors.map((a) => [a.id, a]));
  const tabs: PickerTab[] = [
    { id: "all", label: "All actors", test: () => true },
    { id: "sample", label: "With talking sample", test: (id) => Boolean(byId.get(id)?.sample) },
    { id: "review", label: "Needs review", test: (id) => byId.get(id)?.status !== "approved" || (byId.get(id)?.angles ?? 0) < (byId.get(id)?.angleTotal ?? 0) },
  ];
  return (
    <MediaPicker
      items={actors.map(actorPickerItem)}
      tabs={tabs}
      facets={ACTOR_FACETS}
      searchPlaceholder="Search actors, looks, use cases"
      renderDetail={(i) => <ActorDetail a={byId.get(i.id)!}><Link href={`/actors/${i.id}`} className="btn-secondary px-3 py-1.5 text-xs">Open actor page</Link></ActorDetail>}
    />
  );
}
