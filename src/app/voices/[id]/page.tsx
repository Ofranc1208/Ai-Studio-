import { notFound } from "next/navigation";
import Link from "next/link";
import { readVoice } from "@/lib/voices/store";
import { VoiceActions } from "@/components/voice-actions";
import { DecisionButtons } from "@/components/review/decision-buttons";
import { effectiveApproval } from "@/lib/quality/approval";
import { IMPORT_ENGINE_ID } from "@/lib/voices/engine";
import { VOICE_PROFILE_PIN, VOICE_TAKE_PIN, takeSha, voiceProfilePin } from "@/lib/voices/approval";

export const dynamic = "force-dynamic";

export default async function VoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let voice;
  try {
    voice = await readVoice(id);
  } catch {
    notFound();
  }
  const v = voice;
  const profile = effectiveApproval(v.approval, { [VOICE_PROFILE_PIN]: voiceProfilePin(v) });
  const takes = await Promise.all(
    v.samples.map(async (s) => ({ s, status: effectiveApproval(s.approval ?? { status: "pending_review", by: null, at: null }, { [VOICE_TAKE_PIN]: await takeSha(v, s) }) })),
  );
  return (
    <div className="space-y-8 max-w-3xl">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">{voice.displayName}</h2>
        <p className="text-sm text-zinc-400">
          {voice.id} · {voice.engine.provider ?? voice.engine.id} {voice.engine.model} · {voice.engine.license} · profile {profile.status}{profile.reason ? ` (${profile.reason})` : ""}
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
      <VoiceActions id={voice.id} defaultInstruct={voice.characteristics.instruct} canGenerate={voice.engine.id !== IMPORT_ENGINE_ID} />
      <section className="space-y-4">
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">Takes</h3>
        {voice.samples.length === 0 ? <p className="text-sm text-zinc-500">No takes yet.</p> : null}
        {takes.map(({ s: sample, status }) => (
          <figure key={sample.file} className="rounded-xl border border-ink-700 bg-ink-900 p-4 space-y-2">
            <figcaption className="text-sm text-zinc-300">{sample.text}</figcaption>
            <audio controls preload="metadata" src={`/api/voices/${voice.id}/media/${encodeURIComponent(sample.file)}`} className="w-full" />
            <p className="text-xs text-zinc-500">
              {sample.file} · {sample.source ? `${sample.source.kind} ${sample.source.provider}` : "legacy"} · take {status.status}
              {status.reason ? ` (${status.reason})` : ""}
              {sample.approval?.by ? ` · by ${sample.approval.by}` : ""}
            </p>
            <DecisionButtons endpoint={`/api/voices/${voice.id}/takes/${encodeURIComponent(sample.file)}/review`} />
          </figure>
        ))}
      </section>
    </div>
  );
}
