"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type VoiceOption = { id: string; displayName: string; samples: Array<{ file: string; text: string }> };
type ActorOption = { id: string; displayName: string; hasPortrait: boolean; voiceProfile: string | null; approval: string };

export function UgcActions({ actors, voices }: { actors: ActorOption[]; voices: VoiceOption[] }) {
  const router = useRouter();
  const [actorId, setActorId] = useState(actors[0]?.id ?? "");
  const actor = actors.find((a) => a.id === actorId);
  const linkedVoice = voices.find((v) => v.id === actor?.voiceProfile) ?? voices[0];
  const [voiceId, setVoiceId] = useState(linkedVoice?.id ?? "");
  const voice = voices.find((v) => v.id === voiceId) ?? linkedVoice;
  const [takeFile, setTakeFile] = useState(voice?.samples[0]?.file ?? "");
  const [prompt, setPrompt] = useState("");
  const [experimental, setExperimental] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ugc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actorId,
          voiceId,
          takeFile,
          prompt: prompt.trim() || undefined,
          experimental,
        }),
      });
      const body = (await res.json()) as { clip?: { id: string }; error?: string };
      if (!res.ok || !body.clip) throw new Error(body.error || "Generation failed.");
      router.push(`/ugc/${body.clip.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-xl border border-ink-700 bg-ink-900 p-5 space-y-3 text-sm">
      <h3 className="text-sm uppercase tracking-wide text-zinc-500">New talking clip</h3>
      <p className="text-xs text-zinc-500">
        Production clips need an approved master portrait (or approved scene), an approved voice profile and an approved
        take. Tick experimental to try unapproved inputs; experimental clips can never be approved. One GPU job at a time.
      </p>
      <label className="block space-y-1">
        <span className="text-zinc-500">Actor</span>
        <select className="w-full bg-ink-800 rounded-md px-2 py-1.5" value={actorId} onChange={(e) => setActorId(e.target.value)}>
          {actors.map((a) => (
            <option key={a.id} value={a.id}>
              {a.displayName} ({a.approval}){a.hasPortrait ? "" : " — no portrait"}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-zinc-500">Voice</span>
        <select className="w-full bg-ink-800 rounded-md px-2 py-1.5" value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
          {voices.map((v) => (
            <option key={v.id} value={v.id}>{v.displayName}</option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-zinc-500">Take</span>
        <select className="w-full bg-ink-800 rounded-md px-2 py-1.5" value={takeFile} onChange={(e) => setTakeFile(e.target.value)}>
          {(voice?.samples ?? []).map((s) => (
            <option key={s.file} value={s.file}>{s.text.slice(0, 80) || s.file}</option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-zinc-500">Prompt override (optional)</span>
        <textarea className="w-full bg-ink-800 rounded-md px-2 py-1.5 min-h-24" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-zinc-400">
        <input type="checkbox" checked={experimental} onChange={(e) => setExperimental(e.target.checked)} />
        Experimental (allows unapproved inputs; the clip can never be approved)
      </label>
      {error ? <p className="text-red-400">{error}</p> : null}
      <button type="submit" disabled={busy || !actorId || !takeFile} className="rounded-md bg-brass-500 text-ink-950 px-3 py-1.5 font-medium disabled:opacity-50">
        {busy ? "Generating…" : "Generate talking clip"}
      </button>
    </form>
  );
}
