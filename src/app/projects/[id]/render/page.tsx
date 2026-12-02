import Link from "next/link";
import { RenderControls } from "@/components/render-controls";
import { Chip, Empty, fmtET, Panel, StepIntro, TECHNIQUE_COLOR, TECHNIQUE_LABEL } from "@/components/ui";
import { effectiveCuts, findShot, projectIssues } from "@/lib/projects/shots";
import { loadProgress, loadProject } from "../data";

export const dynamic = "force-dynamic";

/** Step 5 · Render: the timeline and cut list, render preview/final, and the player with its output checks. */
export default async function RenderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const { id } = await params;
  const { v } = await searchParams;
  const p = await loadProject(id);
  const g = await loadProgress(id);
  const api = `/api/projects/${p.id}`;
  const thumbs = new Map(g.shots.map((s) => [s.id, s.thumb]));
  const cuts = effectiveCuts(p);
  const starts = cuts.map((_, i) => cuts.slice(0, i).reduce((a, c) => a + c.durationS, 0));
  const placed = cuts.map((c, i) => ({ ...c, i, start: starts[i]!, technique: findShot(p, c.shotId).technique }));
  const total = cuts.reduce((a, c) => a + c.durationS, 0);
  const firstCut = new Map<string, number>();
  for (const c of placed) if (!firstCut.has(c.shotId)) firstCut.set(c.shotId, c.start);
  const dialogue = p.shots.filter((s) => s.technique === "talking" && s.audio && firstCut.has(s.id)).map((s) => ({ id: s.id, start: firstCut.get(s.id)!, dur: s.durationS })).sort((a, b) => a.start - b.start);
  const issues = projectIssues(p);
  const notReady = g.shots.filter((s) => !s.ready);
  const finalBlocked = notReady.length ? `${notReady.length} of ${g.shots.length} shots are not approved and current` : null;
  const renders = [...p.renders].reverse();
  const shown = renders.find((r) => String(r.version) === v) ?? renders[0];
  const pct = (x: number) => `${(x / total) * 100}%`;
  const ticks = Array.from({ length: Math.floor(total / 5) + 1 }, (_, k) => k * 5);
  const over = placed.filter((c) => c.durationS > p.format.maxCutS + 1e-6);

  return (
    <div className="space-y-6">
      <StepIntro step="Step 5 of 5 · Render" title="Put it together">
        The timeline shows every cut in order. Press <b className="text-zinc-200">Preview</b> for a quick draft that checks the cuts, sound and timing (it can include clips you have not approved). When every shot is approved, make the <b className="text-zinc-200">Final render</b>, which is the file you publish.
      </StepIntro>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6">
          <Panel title="Timeline" subtitle={`${cuts.length} cuts · ${total.toFixed(2)}s (target ${p.format.durationS}s) · longest cut ${Math.max(0, ...cuts.map((c) => c.durationS)).toFixed(2)}s (max ${p.format.maxCutS}s)`}
            actions={<div className="flex flex-wrap gap-1.5">{Object.entries(TECHNIQUE_LABEL).map(([k, l]) => <span key={k} className="flex items-center gap-1 text-[11px] text-zinc-400"><span className={`h-2 w-2 rounded-sm ${TECHNIQUE_COLOR[k]}`} />{l}</span>)}</div>}>
            {cuts.length ? (
              <div className="space-y-1.5">
                <div className="relative h-4 text-[10px] text-zinc-500">{ticks.map((s) => <span key={s} className="absolute -translate-x-1/2" style={{ left: pct(s) }}>{s}s</span>)}</div>
                <div className="relative flex h-24 overflow-hidden rounded-xl border border-ink-700 bg-ink-950">
                  {placed.map((c) => (
                    <Link key={c.i} href={`/projects/${p.id}/shots/${c.shotId}`} title={`${c.i + 1}. ${c.shotId} · ${c.durationS}s${c.text ? ` · “${c.text}”` : ""}`} className="group relative h-full border-r border-ink-950" style={{ width: pct(c.durationS) }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {thumbs.get(c.shotId) ? <img src={thumbs.get(c.shotId)!} alt="" loading="lazy" className="h-full w-full object-cover opacity-80 group-hover:opacity-100" /> : <div className="h-full w-full bg-ink-800" />}
                      <span className={`absolute inset-x-0 bottom-0 h-1.5 ${TECHNIQUE_COLOR[c.technique]}`} />
                      <span className="absolute left-0.5 top-0.5 rounded bg-black/60 px-0.5 text-[9px] text-white">{c.i + 1}</span>
                    </Link>
                  ))}
                </div>
                <div className="relative h-6 rounded-lg bg-ink-950">
                  {dialogue.map((d) => <span key={d.id} title={`dialogue ${d.id} · ${d.dur}s`} className="absolute top-1 flex h-4 items-center overflow-hidden whitespace-nowrap rounded bg-brass-500/30 px-1 text-[9px] text-brass-200 ring-1 ring-inset ring-brass-500/50" style={{ left: pct(d.start), width: pct(Math.min(d.dur, total - d.start)) }}>♪ {d.id}</span>)}
                </div>
                <p className="text-[11px] text-zinc-500">Top: picture cuts (click to open the shot). Bottom: dialogue, placed at each talking shot&apos;s first cut so lip sync holds while B-roll covers it.</p>
              </div>
            ) : <Empty>No cuts yet.</Empty>}
            {issues.warnings.length || over.length ? (
              <ul className="mt-3 space-y-0.5 text-xs text-amber-300">{over.length ? <li>• {over.length} cut(s) longer than {p.format.maxCutS}s</li> : null}{issues.warnings.map((w) => <li key={w}>• {w}</li>)}</ul>
            ) : null}
          </Panel>

          <Panel title="Cut list" subtitle={p.edit.cuts.length ? "Explicit cuts from the plan (edit via the Director or the JSON plan)." : "No explicit cuts: one full cut per shot."}>
            <div className="max-h-[480px] overflow-auto rounded-xl border border-ink-700">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-ink-800 text-zinc-400"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Shot</th><th className="px-3 py-2">At</th><th className="px-3 py-2">Length</th><th className="px-3 py-2">Source in</th><th className="px-3 py-2">Move</th><th className="px-3 py-2">Text</th></tr></thead>
                <tbody>
                  {placed.map((c) => (
                    <tr key={c.i} className="border-t border-ink-700/70 hover:bg-ink-800/50">
                      <td className="px-3 py-1.5 tabular-nums text-zinc-500">{c.i + 1}</td>
                      <td className="px-3 py-1.5"><span className={`mr-1.5 inline-block h-2 w-2 rounded-sm ${TECHNIQUE_COLOR[c.technique]}`} /><Link className="text-zinc-200" href={`/projects/${p.id}/shots/${c.shotId}`}>{c.shotId}</Link></td>
                      <td className="px-3 py-1.5 tabular-nums text-zinc-400">{c.start.toFixed(2)}s</td>
                      <td className={`px-3 py-1.5 tabular-nums ${c.durationS > p.format.maxCutS ? "text-amber-300" : "text-zinc-300"}`}>{c.durationS.toFixed(2)}s</td>
                      <td className="px-3 py-1.5 tabular-nums text-zinc-500">{c.inS}s</td>
                      <td className="px-3 py-1.5 text-zinc-500">{c.zoom[0] !== 1 || c.zoom[1] !== 1 ? `zoom ${c.zoom.join("→")}` : "—"}{c.focusTo ? " · pan" : ""}</td>
                      <td className="max-w-[220px] truncate px-3 py-1.5 text-zinc-400" title={c.text ?? ""}>{c.text ? c.text.replace(/\n/g, " / ") : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Render">
            <RenderControls projectId={p.id} finalBlocked={finalBlocked} />
          </Panel>
          <Panel title={shown ? `render v${shown.version}${shown.preview ? " · preview" : ""}` : "Player"} subtitle={shown ? `${fmtET(shown.at)} · sha ${shown.sha256.slice(0, 12)}` : undefined}
            actions={shown ? <Chip tone={shown.validation?.ok ? "ok" : shown.validation ? "bad" : "muted"}>{shown.validation ? (shown.validation.ok ? "✓ all checks pass" : "checks failed") : "not validated"}</Chip> : null}>
            {shown ? (
              <div className="space-y-3">
                <video key={shown.file} controls preload="metadata" playsInline src={`${api}/media/${shown.file}`} className="mx-auto max-h-[70vh] w-full rounded-xl border border-ink-700 bg-black" />
                <div className="flex flex-wrap gap-3 text-xs">
                  <a className="text-brass-400" href={`${api}/media/${shown.file}`} download>Download MP4</a>
                  <a className="text-brass-400" href={`${api}/media/${shown.edlFile}`} target="_blank" rel="noreferrer">EDL</a>
                  <span className="text-zinc-500">{shown.file}</span>
                </div>
                {shown.validation ? (
                  <ul className="divide-y divide-ink-700 rounded-xl border border-ink-700 text-xs">
                    {shown.validation.checks.map((c) => <li key={c.label} className="flex items-start gap-2 px-3 py-1.5"><span className={c.ok ? "text-emerald-400" : "text-red-400"}>{c.ok ? "✓" : "✗"}</span><span className="w-28 shrink-0 text-zinc-300">{c.label}</span><span className="text-zinc-500">{c.detail}</span></li>)}
                  </ul>
                ) : null}
                {renders.length > 1 ? (
                  <div className="flex flex-wrap gap-1.5">{renders.map((r) => <Link key={r.version} href={`/projects/${p.id}/render?v=${r.version}`} className={`rounded-full border px-2.5 py-0.5 text-xs ${r.version === shown.version ? "border-brass-500 text-brass-300" : "border-ink-600 text-zinc-400"}`}>v{r.version}{r.preview ? " preview" : ""}</Link>)}</div>
                ) : null}
              </div>
            ) : <Empty>No renders yet. Render a preview to watch the cut.</Empty>}
          </Panel>
        </div>
      </div>
    </div>
  );
}
