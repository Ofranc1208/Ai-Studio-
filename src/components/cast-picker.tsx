"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActorCard, TagFilter, type ActorCardData } from "@/components/actor-card";

/** Pick the project's cast. The first actor leads; shots without an actor take the lead's master and voice. */
export function CastPicker({ projectId, actors, initial }: { projectId: string; actors: ActorCardData[]; initial: string[] }) {
  const router = useRouter();
  const [cast, setCast] = useState<string[]>(initial);
  const [saved, setSaved] = useState<string[]>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [tag, setTag] = useState("");
  const shown = tag ? actors.filter((a) => a.tags.includes(tag) || cast.includes(a.id)) : actors;
  const dirty = cast.join() !== saved.join();
  const toggle = (id: string) => setCast((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const lead = (id: string) => setCast((c) => [id, ...c.filter((x) => x !== id)]);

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
      <div className="panel flex flex-wrap items-center gap-3 p-4">
        <p className="text-sm text-zinc-300">{cast.length ? <>Cast: <b className="text-zinc-50">{cast.map((id) => actors.find((a) => a.id === id)?.name ?? id).join(", ")}</b></> : "Nobody picked yet."}</p>
        <button type="button" onClick={save} disabled={busy || !dirty || cast.length === 0} className="btn-primary">{busy ? "Saving…" : dirty ? "Save cast" : "Saved ✓"}</button>
        {!dirty && cast.length ? <Link href={`/projects/${projectId}/story`} className="btn-secondary">Next: Story →</Link> : null}
        <Link href="/actors/new" className="btn-ghost ml-auto text-xs">+ Create a new actor</Link>
        {msg ? <p className={`w-full text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p> : null}
      </div>
      <TagFilter actors={actors} value={tag} onChange={setTag} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {shown.map((a) => {
          const on = cast.includes(a.id);
          return (
            <ActorCard key={a.id} a={a} selected={on} badge={on ? (cast[0] === a.id ? "Lead" : "In cast") : undefined}>
              <button type="button" onClick={() => toggle(a.id)} className={on ? "btn-secondary px-3 py-1.5 text-xs" : "btn-primary px-3 py-1.5 text-xs"}>{on ? "Remove" : "Use in this project"}</button>
              {on && cast[0] !== a.id ? <button type="button" onClick={() => lead(a.id)} className="btn-ghost px-2 py-1.5 text-xs">Make lead</button> : null}
            </ActorCard>
          );
        })}
      </div>
    </div>
  );
}
