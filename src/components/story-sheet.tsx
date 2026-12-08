import Link from "next/link";
import type { SheetGroup } from "@/lib/projects/story-sheet";

function seconds(n: number | null): string {
  return n === null ? "not measured" : `${n.toFixed(2)} s`;
}

/** Read-only. Edits happen in the script box and on each shot's page. */
export function StorySheet({ projectId, groups }: { projectId: string; groups: SheetGroup[] }) {
  if (!groups.length) return null;
  return (
    <section className="mb-6 space-y-3">
      <h3 className="text-sm font-semibold text-zinc-200">The story, as saved</h3>
      {groups.map((g) => (
        <article key={g.id} className="rounded-xl border border-ink-700 bg-ink-950/60 p-3">
          <p className="text-xs uppercase tracking-wide text-zinc-500">{g.id}</p>
          {g.purpose ? <p className="text-sm text-zinc-200">{g.purpose}</p> : null}
          <dl className="mt-1 space-y-0.5 text-xs text-zinc-500">
            {g.change ? <div><dt className="inline">Changes: </dt><dd className="inline text-zinc-400">{g.change}</dd></div> : null}
            {g.question ? <div><dt className="inline">Question: </dt><dd className="inline text-zinc-400">{g.question}</dd></div> : null}
            {g.reveal ? <div><dt className="inline">Reveals: </dt><dd className="inline text-zinc-400">{g.reveal}</dd></div> : null}
            {g.withhold ? <div><dt className="inline">Holds back: </dt><dd className="inline text-zinc-400">{g.withhold}</dd></div> : null}
          </dl>
          {g.lines.length ? (
            <ul className="mt-2 space-y-1">
              {g.lines.map((l) => (
                <li key={l.id} className="text-sm text-zinc-200">
                  <span className="mr-2 text-xs text-zinc-500">{l.id}{l.speaker ? ` · ${l.speaker}` : " · narration"}</span>
                  {l.narration}
                  <span className="ml-2 text-xs text-zinc-500">voice {seconds(l.voiceS)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <ul className="mt-2 space-y-2">
            {g.shots.map((s) => (
              <li key={s.id} className="flex gap-3 rounded-lg border border-ink-700 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s.thumb ? <img src={s.thumb} alt={s.id} loading="lazy" className="h-16 w-10 rounded object-cover" /> : <div className="h-16 w-10 rounded bg-ink-800" />}
                <div className="min-w-0 text-xs text-zinc-400">
                  <p><Link className="text-zinc-200 underline" href={`/projects/${projectId}/shots/${s.id}`}>{s.id}</Link>{s.camera ? ` · ${s.camera}` : ""}</p>
                  <p>Cut {seconds(s.editorialS)} · source {seconds(s.sourceS)}</p>
                  {s.imagePrompt ? <p className="truncate">Picture: {s.imagePrompt}</p> : null}
                  {s.motionPrompt ? <p className="truncate">Motion: {s.motionPrompt}</p> : null}
                  {s.onScreenText ? <p>On screen: {s.onScreenText}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}
