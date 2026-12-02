"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  engines: { id: string; title: string }[];
  actors: { id: string; displayName: string; defaultPrompt: string }[];
  voices: { id: string; displayName: string; samples: { file: string; text: string }[] }[];
};

/** Experiment config: engine, actor, voice take, fixed seed, prompt. Posts to the existing /api/ugc service. */
export function LabRunForm({ engines, actors, voices }: Props) {
  const router = useRouter();
  const [engineId, setEngineId] = useState(engines[0]?.id ?? "");
  const [actorId, setActorId] = useState(actors[0]?.id ?? "");
  const [voiceId, setVoiceId] = useState(voices[0]?.id ?? "");
  const voice = voices.find((v) => v.id === voiceId);
  const [takeFile, setTakeFile] = useState(voice?.samples.at(-1)?.file ?? "");
  const [seed, setSeed] = useState("42");
  const [prompt, setPrompt] = useState(actors[0]?.defaultPrompt ?? "");
  const [experimental, setExperimental] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/ugc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ engineId, actorId, voiceId, takeFile, seed: Number(seed), prompt, experimental }),
    });
    const body = (await res.json()) as { clip?: { id: string }; error?: string };
    setBusy(false);
    if (!res.ok || !body.clip) setError(body.error ?? "Generation failed.");
    else router.push(`/lab?a=${body.clip.id}`);
  }

  const field = "w-full bg-ink-800 rounded-md px-2 py-1.5";
  return (
    <form onSubmit={run} className="rounded-xl border border-ink-700 bg-ink-900 p-5 space-y-3 text-sm">
      <h3 className="text-sm uppercase tracking-wide text-zinc-500">Controlled experiment</h3>
      <select className={field} value={engineId} onChange={(e) => setEngineId(e.target.value)}>
        {engines.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
      </select>
      <select className={field} value={actorId} onChange={(e) => { setActorId(e.target.value); setPrompt(actors.find((a) => a.id === e.target.value)?.defaultPrompt ?? prompt); }}>
        {actors.map((x) => <option key={x.id} value={x.id}>{x.displayName}</option>)}
      </select>
      <select className={field} value={voiceId} onChange={(e) => { setVoiceId(e.target.value); setTakeFile(voices.find((v) => v.id === e.target.value)?.samples.at(-1)?.file ?? ""); }}>
        {voices.map((x) => <option key={x.id} value={x.id}>{x.displayName} ({x.id})</option>)}
      </select>
      <select className={field} value={takeFile} onChange={(e) => setTakeFile(e.target.value)}>
        {(voice?.samples ?? []).map((s) => <option key={s.file} value={s.file}>{s.text.slice(0, 80)}</option>)}
      </select>
      <input className={field} value={seed} onChange={(e) => setSeed(e.target.value.replace(/\D/g, ""))} placeholder="Seed" />
      <textarea className={`${field} min-h-24`} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      <label className="flex items-center gap-2 text-zinc-400">
        <input type="checkbox" checked={experimental} onChange={(e) => setExperimental(e.target.checked)} />
        Experimental (allows unapproved inputs; the clip can never be approved)
      </label>
      {error ? <p className="text-red-400">{error}</p> : null}
      <button type="submit" disabled={busy || !takeFile || !seed} className="rounded-md bg-brass-500 text-ink-950 px-3 py-1.5 font-medium disabled:opacity-50">
        {busy ? "Rendering (one GPU job at a time)…" : "Run experiment"}
      </button>
    </form>
  );
}
