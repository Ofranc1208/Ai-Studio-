import Link from "next/link";
import { listUgcClips } from "@/lib/ugc/store";
import { listActors } from "@/lib/actors/store";
import { listVoices } from "@/lib/voices/store";
import { UgcActions } from "@/components/ugc-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Talking clips" };

export default async function UgcIndexPage() {
  const [clips, actors, voices] = await Promise.all([listUgcClips(), listActors(), listVoices()]);
  return (
    <div className="space-y-8 max-w-4xl">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Talking clips</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Lip-synced talking clips: an actor&apos;s picture plus a voice take becomes a short 9:16 video. Projects make these for you in the Production step; use this page for a one-off clip or to review them. New clips wait for your approval.
        </p>
      </header>
      <details className="panel p-5">
        <summary className="cursor-pointer text-sm font-medium text-zinc-200 hover:text-brass-300">Make a one-off talking clip</summary>
        <div className="mt-4">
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
        </div>
      </details>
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
