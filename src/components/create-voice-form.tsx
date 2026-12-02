"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CUSTOM_VOICE_SPEAKERS } from "@/lib/voices/schema";

export function CreateVoiceForm({ actors }: { actors: { id: string; displayName: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    const payload = {
      id: String(form.get("id") || ""),
      displayName: String(form.get("displayName") || ""),
      actorId: String(form.get("actorId") || "") || null,
      speaker: String(form.get("speaker") || ""),
      language: String(form.get("language") || "English"),
      instruct: String(form.get("instruct") || ""),
    };
    const res = await fetch("/api/voices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const body = await res.json();
    setPending(false);
    if (!res.ok) {
      setError(body.error ?? "Could not create the voice profile.");
      return;
    }
    router.push(`/voices/${body.voice.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 text-sm">
      <Field name="id" label="Id (lowercase-hyphen)" placeholder="actor-name-voice-01" />
      <Field name="displayName" label="Display name" placeholder="Voice display name" />
      <label className="block space-y-1">
        <span className="text-zinc-400">Link to actor</span>
        <select name="actorId" defaultValue="" className="w-full rounded-md border border-ink-700 bg-ink-950 px-3 py-2">
          <option value="">None</option>
          {actors.map((actor) => (
            <option key={actor.id} value={actor.id}>
              {actor.displayName} ({actor.id})
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-zinc-400">Speaker timbre</span>
        <select name="speaker" required defaultValue="" className="w-full rounded-md border border-ink-700 bg-ink-950 px-3 py-2">
          <option value="" disabled>
            Choose a speaker that matches the actor
          </option>
          {CUSTOM_VOICE_SPEAKERS.map((speaker) => (
            <option key={speaker.id} value={speaker.id}>
              {speaker.id} — {speaker.description} ({speaker.presentation}, native {speaker.nativeLanguage})
            </option>
          ))}
        </select>
      </label>
      <Field name="language" label="Language" defaultValue="English" />
      <label className="block space-y-1">
        <span className="text-zinc-400">Speaking characteristics</span>
        <textarea
          name="instruct"
          rows={3}
          defaultValue="Calm, warm, mid-30s adult presenter. Speak plainly and directly, like a trusted friend. Medium pace, no theatrical accent, closed with a natural finish."
          className="w-full rounded-md border border-ink-700 bg-ink-950 px-3 py-2"
        />
      </label>
      {error ? <p className="text-red-400">{error}</p> : null}
      <button disabled={pending} className="rounded-md bg-brass-500 px-3 py-2 text-ink-950 disabled:opacity-50">
        {pending ? "Saving…" : "Create profile"}
      </button>
    </form>
  );
}

function Field({ name, label, defaultValue, placeholder }: { name: string; label: string; defaultValue?: string; placeholder?: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-zinc-400">{label}</span>
      <input name={name} defaultValue={defaultValue} placeholder={placeholder} className="w-full rounded-md border border-ink-700 bg-ink-950 px-3 py-2" />
    </label>
  );
}
