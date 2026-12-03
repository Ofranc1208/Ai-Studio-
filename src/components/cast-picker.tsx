"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ACTOR_FACETS, ActorDetail, actorPickerItem, type ActorCardData } from "@/components/actor-card";
import { MediaPicker, type PickerTab } from "@/components/media-picker";
import { useUnsavedGuard } from "@/lib/ui/unsaved";

/** Pick the project's cast (HeyGen-style avatar picker). The first actor leads; shots without an actor take the lead's master and voice. */
export type VoiceOption = { id: string; name: string; actorId: string | null };

export function CastPicker({ projectId, actors, initial, voices = [], initialVoices = {} }: { projectId: string; actors: ActorCardData[]; initial: string[]; voices?: VoiceOption[]; initialVoices?: Record<string, string | null> }) {
  const router = useRouter();
  const [cast, setCast] = useState<string[]>(initial);
  const [saved, setSaved] = useState<string[]>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  /** The actor's own voice: the linked profile, else the first voice made for them. */
  const defaultVoice = (id: string) => actors.find((a) => a.id === id)?.voice?.id ?? voices.find((v) => v.actorId === id)?.id ?? null;
  const [voiceFor, setVoiceFor] = useState<Record<string, string | null>>(() => Object.fromEntries(initial.map((id) => [id, initialVoices[id] ?? defaultVoice(id)])));
  const [savedVoices, setSavedVoices] = useState(voiceFor);
  const byId = new Map(actors.map((a) => [a.id, a]));
  const dirty = cast.join() !== saved.join() || cast.some((id) => (voiceFor[id] ?? null) !== (savedVoices[id] ?? null));
  useUnsavedGuard("cast", dirty && !busy);
  // Picking an actor attaches their default voice straight away (change it in the panel).
  const toggle = (id: string) => {
    setCast((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
    setVoiceFor((v) => (id in v ? v : { ...v, [id]: defaultVoice(id) }));
  };
  const lead = (id: string) => setCast((c) => [id, ...c.filter((x) => x !== id)]);
  const tabs: PickerTab[] = [
    { id: "all", label: "All actors", test: () => true },
    { id: "cast", label: "In this project", test: (id) => cast.includes(id) },
    { id: "ready", label: "Ready to use", test: (id) => byId.get(id)?.status === "approved" },
  ];

  const [picks, setPicks] = useState<{ picks: Array<{ id: string; why: string }>; source: string } | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  async function suggest() {
    setSuggesting(true);
    const r = await fetch(`/api/projects/${projectId}/cast`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "suggest" }) });
    const j = (await r.json().catch(() => ({}))) as { picks?: Array<{ id: string; why: string }>; source?: string; error?: string };
    setSuggesting(false);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? "Could not get suggestions." }); return; }
    setPicks({ picks: j.picks ?? [], source: j.source ?? "" });
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    const r = await fetch(`/api/projects/${projectId}/cast`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cast: cast.map((actorId) => ({ actorId, voiceId: voiceFor[actorId] ?? null })) }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string; changed?: string[] };
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? "Could not save the cast." }); return; }
    setSaved(cast);
    setSavedVoices(voiceFor);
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
        <button type="button" onClick={suggest} disabled={suggesting} className="btn-secondary px-3 py-1.5 text-xs" data-testid="suggest-cast">{suggesting ? "Thinking…" : "✦ Suggest top 3"}</button>
        <Link href="/actors/new" className="btn-ghost ml-auto text-xs">+ Create a new actor</Link>
        {msg ? <p className={`w-full text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p> : null}
      </div>
      {picks ? (
        <div className="panel space-y-2 p-3" data-testid="cast-suggestions">
          <p className="text-xs text-zinc-500">Top 3 for this video{picks.source === "luna" ? " (picked by Luna from your brand and idea)" : " (word match; the AI writer was not used)"}:</p>
          {picks.picks.map((x, k) => {
            const a = byId.get(x.id);
            return (
              <div key={x.id} className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {a?.portrait ? <img src={a.portrait} alt={a.name} className="h-10 w-10 rounded-full object-cover object-top" /> : null}
                <p className="min-w-0 flex-1 text-sm text-zinc-300"><b className="text-zinc-50">{k + 1}. {a?.name ?? x.id}</b> · {x.why}</p>
                <button type="button" onClick={() => { if (!cast.includes(x.id)) toggle(x.id); }} disabled={cast.includes(x.id)} className="btn-ghost px-2 py-1 text-xs">{cast.includes(x.id) ? "In cast" : "Use"}</button>
              </div>
            );
          })}
        </div>
      ) : null}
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
              {on ? (
                <label className="w-full space-y-1 text-xs">
                  <span className="text-zinc-500">Voice in this project</span>
                  <select className="field h-8" value={voiceFor[i.id] ?? ""} onChange={(e) => setVoiceFor((v) => ({ ...v, [i.id]: e.target.value || null }))}>
                    <option value="">No voice</option>
                    {[...voices].sort((x, y) => Number(y.actorId === i.id) - Number(x.actorId === i.id) || x.name.localeCompare(y.name)).map((v) => <option key={v.id} value={v.id}>{v.name}{v.actorId === i.id ? " (their voice)" : ""}</option>)}
                  </select>
                </label>
              ) : null}
            </ActorDetail>
          );
        }}
      />
    </div>
  );
}
