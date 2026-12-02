import Link from "next/link";
import { LegacyNote } from "@/components/legacy-note";
import { listUgcClips } from "@/lib/ugc/store";
import { listActors } from "@/lib/actors/store";
import { listVoices } from "@/lib/voices/store";
import { UgcActions } from "@/components/ugc-actions";

export const dynamic = "force-dynamic";

export default async function UgcIndexPage() {
  const [clips, actors, voices] = await Promise.all([listUgcClips(), listActors(), listVoices()]);
  return (
    <div className="space-y-8 max-w-4xl">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">UGC Studio</h2>
        <LegacyNote kind="library" />
        <p className="mt-1 text-sm text-zinc-400">
          Local LTX-2.5 talking clips: actor still + voice take → audio-conditioned video. Clips are saved under the D:
          library as pending review. This first pipeline is a short 5–8s 9:16 talking head.
        </p>
      </header>
      <UgcActions
        actors={actors.map((a) => ({
          id: a.id,
          displayName: a.displayName,
          hasPortrait: Boolean(a.references.masterPortrait),
          voiceProfile: a.references.voiceProfile,
          approval: a.approval.status,
        }))}
        voices={voices.map((v) => ({
          id: v.id,
          displayName: v.displayName,
          samples: v.samples.map((s) => ({ file: s.file, text: s.text })),
        }))}
      />
      <section className="space-y-3">
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">Clips</h3>
        {clips.length === 0 ? <p className="text-sm text-zinc-500">No talking clips yet.</p> : null}
        <ul className="space-y-2">
          {clips.map((clip) => (
            <li key={clip.id}>
              <Link href={`/ugc/${clip.id}`} className="block rounded-xl border border-ink-700 bg-ink-900 p-4 hover:border-brass-500">
                <p className="text-sm text-zinc-100">{clip.displayName}</p>
                <p className="text-xs text-zinc-500">
                  {clip.id} · {clip.width}×{clip.height} · {clip.durationS.toFixed(2)}s · {clip.approval.status}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
