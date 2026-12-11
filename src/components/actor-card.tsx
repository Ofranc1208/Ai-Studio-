"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { MediaPicker, type PickerItem, type PickerTab } from "@/components/media-picker";
import { Chip } from "@/components/ui";
import { withWidth } from "@/lib/media/width";
import type { ActorCardData, ActorLook } from "@/lib/actors/card-types";

export type { ActorCardData, ActorLook };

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
  { key: "age", label: "Apparent age", order: ["20s", "30s", "40s", "50s", "60s+"] },
  { key: "format", label: "Format" },
  { key: "evidence", label: "Evidence" },
];

const LEVEL_LABEL: Record<string, string> = { demonstrated: "Shown on video", still: "Approved still", provisional: "Unapproved still", untested: "Untested", limitation: "Known limitation", failed: "Rejected" };

export function actorPickerItem(a: ActorCardData): PickerItem {
  const i = a.identity;
  const gender = /woman|female/i.test(i.gender) ? "Women" : /man|male/i.test(i.gender) ? "Men" : i.gender ? "Other" : "";
  const shown = a.capabilities.filter((c) => c.level === "demonstrated" || c.level === "still").length;
  return {
    id: a.id,
    name: a.name,
    thumb: withWidth(a.portrait, 480),
    preview: a.sample,
    meta: [i.apparentAge, a.formats.slice(0, 2).join(", ")].filter(Boolean).join(" · "),
    facets: { gender, age: ageBucket(i.apparentAge), format: a.formats.join(" | "), evidence: a.sample ? "Talking sample" : "Stills only" },
    search: [i.apparentAge, i.ethnicity, i.hair, ...i.distinguishing, ...a.formats, ...a.potentialRoles, ...a.tags, `${shown} approved`].join(" "),
  };
}

/** The right-hand panel for one actor: talking sample, identity, casting options, evidence and every reference. */
export function ActorDetail({ a, children }: { a: ActorCardData; children?: ReactNode }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="mx-auto aspect-[9/16] w-full max-w-[240px] overflow-hidden rounded-xl border border-ink-700 bg-ink-800">
        {a.sample ? (
          <video key={a.sample} src={a.sample} poster={withWidth(a.portrait, 720) ?? undefined} controls playsInline preload="metadata" className="h-full w-full object-cover" />
        ) : a.portrait ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={withWidth(a.portrait, 720) ?? a.portrait} alt={a.name} className="h-full w-full object-cover" />
        ) : null}
      </div>
      <div>
        <Link href={`/actors/${a.id}`} className="text-base font-semibold text-zinc-50 hover:text-brass-300">{a.name}</Link>
        <p className="text-xs text-zinc-400">{[a.identity.apparentAge && `apparent age ${a.identity.apparentAge}`, a.identity.ethnicity].filter(Boolean).join(" · ")}</p>
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
      <ActorProfile a={a} />
      {a.looks.length ? (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">Angles ({a.looks.length}/{a.angleTotal})</p>
          <LookGrid looks={a.looks} />
        </div>
      ) : <p className="text-xs text-zinc-500">No reference angles yet.</p>}
      {(a.refs ?? []).map((group) => (
        <div key={group.id}>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">{group.label} ({group.have}/{group.total}{group.pending ? `, ${group.pending} pending review` : ""})</p>
          {group.items.length ? <LookGrid looks={group.items} /> : <p className="text-xs text-zinc-500">Not made yet.</p>}
        </div>
      ))}
      <div className="flex flex-wrap gap-1.5">
        <Chip tone={TONE[a.status]}>{LABEL[a.status]}</Chip>
        {a.status === "approved" && a.authority !== "owner" ? <Chip tone="warn">approved by {a.authority === "delegated" ? "a delegated agent" : a.authority}</Chip> : null}
        <Chip tone={a.angles >= a.angleTotal ? "ok" : "muted"}>{a.angles}/{a.angleTotal} angles approved</Chip>
        {!a.sample ? <Chip>no sample clip yet</Chip> : null}
      </div>
    </div>
  );
}

/** What the pictures show, the casting options and the evidence behind them. */
export function ActorProfile({ a }: { a: Pick<ActorCardData, "identity" | "formats" | "potentialRoles" | "direction" | "avoid" | "voice" | "limitations" | "capabilities" | "tags"> }) {
  const i = a.identity;
  const counts = Object.entries(a.capabilities.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.level]: (acc[c.level] ?? 0) + 1 }), {}));
  return (
    <dl className="space-y-2 text-sm">
      <Row label="Looks">{[i.hair, i.build && `${i.build} build`, ...i.distinguishing].filter(Boolean).join("; ") || <span className="text-zinc-500">not recorded</span>}</Row>
      {i.baseWardrobe ? <Row label="Base wardrobe">{i.baseWardrobe}</Row> : null}
      <Row label="Formats">{a.formats.join(" · ") || <span className="text-zinc-500">not set</span>}</Row>
      {a.potentialRoles.length ? <Row label="Possible fictional roles">{a.potentialRoles.join(" · ")}</Row> : null}
      {a.direction ? <Row label="Direction">{a.direction}</Row> : null}
      {a.avoid ? <Row label="Casting cautions">{a.avoid}</Row> : null}
      {a.limitations.length ? <Row label="Known limitations"><ul className="list-disc pl-4">{a.limitations.map((l) => <li key={l}>{l}</li>)}</ul></Row> : null}
      <Row label="Evidence">{counts.map(([level, n]) => `${LEVEL_LABEL[level] ?? level}: ${n}`).join(" · ")}</Row>
      <Row label="Voice">{a.voice ? <><Link href={`/voices/${a.voice.id}`} className="underline">{a.voice.name}</Link>{a.voice.wordsPerMinute ? <span className="text-xs text-zinc-500"> · measured {Math.round(a.voice.wordsPerMinute)} wpm on one line, not heard by the studio</span> : null}{a.voice.approved ? null : <span className="text-xs text-amber-300"> · not approved</span>}</> : <span className="text-zinc-500">none yet</span>}</Row>
      {a.tags.length ? <div className="flex flex-wrap gap-1">{a.tags.map((t) => <span key={t} className="rounded bg-ink-800 px-1.5 py-0.5 text-[10px] text-zinc-400">{t}</span>)}</div> : null}
    </dl>
  );
}

function LookGrid({ looks }: { looks: ActorLook[] }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {looks.map((l) => (
        <a key={l.angle} href={l.src} target="_blank" rel="noreferrer" title={`${l.label}${l.approved ? " (approved)" : " (pending review)"}`} className={`relative aspect-[9/16] overflow-hidden rounded-md border ${l.approved ? "border-emerald-500/60" : "border-ink-700"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={withWidth(l.src, 360) ?? l.src} alt={l.label} loading="lazy" className="h-full w-full object-cover" />
          {l.approved ? <span className="absolute right-0.5 top-0.5 text-[10px] text-emerald-300">✓</span> : null}
        </a>
      ))}
    </div>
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
      searchPlaceholder="Search actors, looks, formats, roles"
      renderDetail={(i) => <ActorDetail a={byId.get(i.id)!}><Link href={`/actors/${i.id}`} className="btn-secondary px-3 py-1.5 text-xs">Open actor page</Link></ActorDetail>}
    />
  );
}
