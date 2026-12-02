import Link from "next/link";
import { LegacyNote } from "@/components/legacy-note";
import { listActors } from "@/lib/actors/store";
import { LIPSYNC_ENGINES } from "@/lib/lipsync/engine";
import { listUgcClips } from "@/lib/ugc/store";
import { defaultTalkingPrompt } from "@/lib/ugc/schema";
import { listVoices } from "@/lib/voices/store";
import { ClipPanel } from "@/components/lab/clip-panel";
import { LabRunForm } from "@/components/lab/run-form";

export const dynamic = "force-dynamic";

/** Production Lab: preview voices, run controlled experiments, A/B takes, review. Reuses the UGC services. */
export default async function LabPage({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) {
  const { a, b } = await searchParams;
  const [clips, voices, actors] = await Promise.all([listUgcClips(), listVoices(), listActors()]);
  const picked = [a, b].map((id) => clips.find((c) => c.id === id)).filter((c) => c !== undefined);
  const shown = picked.length > 0 ? picked : clips.slice(0, 1);

  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Production Lab</h2>
        <LegacyNote kind="superseded" />
        <p className="text-sm text-zinc-400">
          A finished render is only <code>generation_completed</code>. Technical validation is measured; production approval is yours.
        </p>
      </header>

      <section className="space-y-3">
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">Voice preview</h3>
        <div className="grid gap-3 md:grid-cols-2">
          {voices.map((v) => {
            const last = v.samples.at(-1);
            return (
              <div key={v.id} className="rounded-xl border border-ink-700 bg-ink-900 p-4 text-sm space-y-1">
                <p className="text-zinc-200">{v.displayName} <span className="text-zinc-500">({v.id})</span></p>
                <p className="text-zinc-500">{v.characteristics.speaker} · {v.characteristics.language} · {v.approval.status} · {v.samples.length} takes</p>
                {last ? (
                  <>
                    <audio controls preload="none" src={`/api/voices/${v.id}/media/${encodeURIComponent(last.file)}`} className="w-full" />
                    <p className="text-xs text-zinc-500">“{last.text}” {last.seed != null ? `· seed ${last.seed}` : ""} {last.sha256 ? `· sha ${last.sha256.slice(0, 12)}` : ""}</p>
                  </>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <LabRunForm
        engines={LIPSYNC_ENGINES.map((e) => ({ id: e.id, title: e.title }))}
        actors={actors.map((x) => ({ id: x.id, displayName: x.displayName, defaultPrompt: defaultTalkingPrompt(x.presentation.subject, x.presentation.pronoun) }))}
        voices={voices.map((v) => ({ id: v.id, displayName: v.displayName, samples: v.samples.map((s) => ({ file: s.file, text: s.text })) }))}
      />

      <section className="space-y-3">
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">Takes</h3>
        <table className="w-full text-sm">
          <thead className="text-left text-zinc-500">
            <tr><th>Clip</th><th>Engine</th><th>Technical</th><th>Production</th><th>A/B</th></tr>
          </thead>
          <tbody>
            {clips.map((c) => (
              <tr key={c.id} className="border-t border-ink-800">
                <td className="py-1">{c.id}</td>
                <td>{c.engineId}</td>
                <td>{c.quality.technical.status}</td>
                <td>{c.quality.production.status}</td>
                <td className="space-x-2">
                  <Link className="text-brass-400" href={`/lab?a=${c.id}${b ? `&b=${b}` : ""}`}>A</Link>
                  <Link className="text-brass-400" href={`/lab?${a ? `a=${a}&` : ""}b=${c.id}`}>B</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={`grid gap-6 ${shown.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {shown.map((clip) => (
          <ClipPanel key={clip.id} clip={clip} />
        ))}
      </section>
    </div>
  );
}
