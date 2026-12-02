import { DirectorPaste } from "@/components/director-paste";
import { PlanEditor } from "@/components/project-actions";
import { Chip, Empty, Panel } from "@/components/ui";
import { orderedShots } from "@/lib/projects/shots";
import { loadProject } from "../data";

export const dynamic = "force-dynamic";

/** Step 1 · Story: the brief, hook, claims and script lines; update them from the Director. */
export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const shots = orderedShots(p);
  const usedBy = (lineId: string) => shots.filter((s) => s.lineIds.includes(lineId)).map((s) => s.order);
  const { schema: _s, renders: _r, history: _h, createdAt: _c, updatedAt: _u, ...plan } = p;
  const brief: Array<[string, string]> = [["Topic", p.brief.topic], ["Audience", p.brief.audience], ["Hook", p.brief.hook], ["Takeaway", p.brief.takeaway], ["Call to action", p.brief.cta], ["Disclaimer", p.brief.disclaimer]];
  const words = p.script.lines.reduce((n, l) => n + l.narration.split(/\s+/).filter(Boolean).length, 0);
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <Panel title="Brief" subtitle="What the video must say and to whom.">
          <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-2 text-sm">
            {brief.map(([k, v]) => <div key={k} className="contents"><dt className="text-zinc-500">{k}</dt><dd className={v ? "text-zinc-200" : "text-zinc-600"}>{v || "—"}</dd></div>)}
          </dl>
          {p.brief.hookOptions.length ? (
            <div className="mt-4 space-y-1.5">
              <p className="eyebrow">Hook options</p>
              {p.brief.hookOptions.map((h) => <p key={h} className={`rounded-lg border px-3 py-2 text-sm ${h === p.brief.hook ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-200" : "border-ink-700 text-zinc-400"}`}>{h}{h === p.brief.hook ? <span className="ml-2 text-[11px] uppercase tracking-wide text-emerald-400">chosen</span> : null}</p>)}
            </div>
          ) : null}
        </Panel>

        <Panel title="Script" subtitle={`${p.script.lines.length} lines · ~${words} words · ~${Math.round(words / 2.6)}s spoken`} actions={<Chip tone={p.script.approval.status === "approved" ? "ok" : "warn"}>script {p.script.approval.status.replace(/_/g, " ")}</Chip>}>
          {p.script.lines.length ? (
            <ol className="space-y-2">
              {p.script.lines.map((l, i) => (
                <li key={l.id} className="flex gap-3 rounded-xl border border-ink-700 bg-ink-950/60 px-3 py-2.5">
                  <span className="mt-0.5 w-8 shrink-0 text-xs font-semibold tabular-nums text-brass-400">{String(i + 1).padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-zinc-100">{l.narration || <span className="text-zinc-600">(empty)</span>}</p>
                    {l.voiceDirection ? <p className="mt-0.5 text-xs italic text-zinc-500">{l.voiceDirection}</p> : null}
                  </div>
                  <div className="shrink-0 text-right text-[11px] text-zinc-500">
                    <p>{l.id}{l.speaker ? ` · ${l.speaker}` : ""}</p>
                    {usedBy(l.id).length ? <p>shot {usedBy(l.id).join(", ")}</p> : <p className="text-amber-400">no shot</p>}
                  </div>
                </li>
              ))}
            </ol>
          ) : <Empty>No script yet. Generate it from the brief or paste from the Director.</Empty>}
        </Panel>

        <Panel title="Claims" subtitle="Every factual claim needs a source before it goes on screen.">
          {p.brief.claims.length ? (
            <ul className="space-y-2">
              {p.brief.claims.map((c) => (
                <li key={c.id || c.text} className="rounded-xl border border-ink-700 bg-ink-950/60 px-3 py-2.5 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-zinc-200">{c.id ? <span className="mr-2 text-xs text-zinc-500">{c.id}</span> : null}{c.text}</p>
                    <Chip tone={c.verified ? "ok" : "warn"}>{c.verified ? "✓ verified" : "unverified"}</Chip>
                  </div>
                  {c.source || c.note ? <p className="mt-1 text-xs text-zinc-500">{c.source}{c.note ? ` · ${c.note}` : ""}</p> : null}
                </li>
              ))}
            </ul>
          ) : <Empty>No claims listed.</Empty>}
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title="Update the story" subtitle="Draft with the Director LLM, or paste blocks from ChatGPT. Preview shows exactly what changes before you apply.">
          <DirectorPaste endpoint={`/api/projects/${p.id}/director`} mode="update" />
        </Panel>
        <details className="panel p-5">
          <summary className="cursor-pointer text-sm text-zinc-400 hover:text-brass-300">Advanced: edit the whole plan as JSON</summary>
          <div className="mt-3"><PlanEditor endpoint={`/api/projects/${p.id}`} method="PUT" initial={JSON.stringify(plan, null, 2)} /></div>
        </details>
      </div>
    </div>
  );
}
