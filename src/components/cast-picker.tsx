"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ACTOR_FACETS, ActorDetail, actorPickerItem, type ActorCardData } from "@/components/actor-card";
import { MediaPicker, type PickerTab } from "@/components/media-picker";

/** Pick the project's cast (HeyGen-style avatar picker). The first actor leads; shots without an actor take the lead's master and voice. */
export function CastPicker({ projectId, actors, initial }: { projectId: string; actors: ActorCardData[]; initial: string[] }) {
  const router = useRouter();
  const [cast, setCast] = useState<string[]>(initial);
  const [saved, setSaved] = useState<string[]>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const byId = new Map(actors.map((a) => [a.id, a]));
  const dirty = cast.join() !== saved.join();
  const toggle = (id: string) => setCast((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const lead = (id: string) => setCast((c) => [id, ...c.filter((x) => x !== id)]);
  const tabs: PickerTab[] = [
    { id: "all", label: "All actors", test: () => true },
    { id: "cast", label: "In this project", test: (id) => cast.includes(id) },
    { id: "ready", label: "Ready to use", test: (id) => byId.get(id)?.status === "approved" },
  ];

  async function save() {
    setBusy(true);
    setMsg(null);
    const r = await fetch(`/api/projects/${projectId}/cast`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cast: cast.map((actorId) => ({ actorId })) }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string; changed?: string[] };
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? "Could not save the cast." }); return; }
    setSaved(cast);
    setMsg({ ok: true, text: j.changed?.length ? `Saved. ${j.changed.length} shot${j.changed.length > 1 ? "s" : ""} now use ${cast[0]}.` : "Saved." });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center gap-3 p-3">
        <div className="flex -space-x-2">
          {cast.map((id) => {
            const a = byId.get(id);
            // eslint-disable-next-line @next/next/no-img-element
            return a?.portrait ? <img key={id} src={a.portrait} alt={a.name} title={a.name} className="h-10 w-10 rounded-full border-2 border-ink-900 object-cover object-top" /> : null;
          })}
        </div>
        <p className="text-sm text-zinc-300">{cast.length ? <>Cast: <b className="text-zinc-50">{cast.map((id) => byId.get(id)?.name ?? id).join(", ")}</b> <span className="text-xs text-zinc-500">(first is the lead)</span></> : "Nobody picked yet."}</p>
        <button type="button" onClick={save} disabled={busy || !dirty || cast.length === 0} className="btn-primary">{busy ? "Saving…" : dirty ? "Save cast" : "Saved ✓"}</button>
        {!dirty && cast.length ? <Link href={`/projects/${projectId}/story`} className="btn-secondary">Next: Story →</Link> : null}
        <Link href="/actors/new" className="btn-ghost ml-auto text-xs">+ Create a new actor</Link>
        {msg ? <p className={`w-full text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p> : null}
      </div>
      <MediaPicker
        items={actors.map(actorPickerItem)}
        tabs={tabs}
        facets={ACTOR_FACETS}
        selected={cast}
        initialFocus={cast[0]}
        badgeFor={(id) => (cast[0] === id ? "Lead" : cast.includes(id) ? "In cast" : undefined)}
        searchPlaceholder="Search actors, looks, use cases"
        renderDetail={(i) => {
          const on = cast.includes(i.id);
          return (
            <ActorDetail a={byId.get(i.id)!}>
              <button type="button" onClick={() => toggle(i.id)} className={on ? "btn-secondary px-3 py-1.5 text-xs" : "btn-primary px-3 py-1.5 text-xs"}>{on ? "Remove from project" : "Use in this project"}</button>
              {on && cast[0] !== i.id ? <button type="button" onClick={() => lead(i.id)} className="btn-ghost px-2 py-1.5 text-xs">Make lead</button> : null}
            </ActorDetail>
          );
        }}
      />
    </div>
  );
}
