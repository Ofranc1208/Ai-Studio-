import { notFound } from "next/navigation";
import Link from "next/link";
import { readVoice } from "@/lib/voices/store";
import { VoiceActions } from "@/components/voice-actions";

export const dynamic = "force-dynamic";

export default async function VoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let voice;
  try {
    voice = await readVoice(id);
  } catch {
    notFound();
  }
  return (
    <div className="space-y-8 max-w-3xl">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">{voice.displayName}</h2>
        <p className="text-sm text-zinc-400">
          {voice.id} · {voice.engine.model} · {voice.engine.license} · {voice.approval.status}
        </p>
        {voice.actorId ? (
          <p className="text-sm text-zinc-400">
            Linked actor: <Link className="text-brass-400" href={`/actors/${voice.actorId}`}>{voice.actorId}</Link>
          </p>
        ) : null}
      </header>
      <section className="rounded-xl border border-ink-700 bg-ink-900 p-5 space-y-2 text-sm">
        <p><span className="text-zinc-500">Speaker:</span> {voice.characteristics.speaker}</p>
        <p><span className="text-zinc-500">Language:</span> {voice.characteristics.language}</p>
        <p><span className="text-zinc-500">Characteristics:</span> {voice.characteristics.instruct || "—"}</p>
      </section>
      <VoiceActions id={voice.id} defaultInstruct={voice.characteristics.instruct} />
      <section className="space-y-4">
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">Takes</h3>
        {voice.samples.length === 0 ? <p className="text-sm text-zinc-500">No takes yet.</p> : null}
        {voice.samples.map((sample) => (
          <figure key={sample.file} className="rounded-xl border border-ink-700 bg-ink-900 p-4 space-y-2">
            <figcaption className="text-sm text-zinc-300">{sample.text}</figcaption>
            <audio controls src={`/api/voices/${voice.id}/media/${encodeURIComponent(sample.file)}`} className="w-full" />
            <p className="text-xs text-zinc-500">{sample.file}</p>
          </figure>
        ))}
      </section>
    </div>
  );
}
