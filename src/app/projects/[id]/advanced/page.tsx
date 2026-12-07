import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { ActionButton, AttachForm, PlanEditor, ReviewerField, type AttachOptions } from "@/components/project-actions";
import { DirectorPaste } from "@/components/director-paste";
import { StoryboardGenerate } from "@/components/storyboard-generate";
import { GateStatus } from "@/components/review/gate-status";
import { listActors } from "@/lib/actors/store";
import { resolveFfmpeg, resolveFfprobe } from "@/lib/editor/media";
import { loadProductionContext } from "@/lib/projects/context";
import { shotFreshness } from "@/lib/projects/freshness";
import { storyboardPlan } from "@/lib/projects/storyboard";
import { BROLL_RECIPES, resolveBrollRecipe } from "@/lib/projects/motion";
import { resolveShotMedia } from "@/lib/projects/refs";
import { listScenes, readScene } from "@/lib/scenes/store";
import { listUgcClips } from "@/lib/ugc/store";
import { listVoices } from "@/lib/voices/store";
import type { AssetRef, Project, Shot } from "@/lib/projects/schema";
import { effectiveCuts, orderedShots, projectIssues, selectedTake } from "@/lib/projects/shots";
import { readProject } from "@/lib/projects/store";
import type { GateCheck } from "@/lib/quality/approval";

export const dynamic = "force-dynamic";

const SECTIONS = ["story", "assets", "storyboard", "generate", "editor"] as const;

function refLink(ref: AssetRef | null, projectId: string): { href: string; label: string } | null {
  if (!ref) return null;
  if (ref.kind === "scene") return { href: `/scenes/${ref.id}`, label: `scene ${ref.id}` };
  if (ref.kind === "ugc") return { href: `/ugc/${ref.id}`, label: `clip ${ref.id}` };
  if (ref.kind === "voiceTake") return { href: `/voices/${ref.id}`, label: `voice ${ref.id} · ${ref.file}` };
  return { href: `/api/projects/${projectId}/media/${ref.file}`, label: ref.file ?? "file" };
}

function RefLink({ r, projectId }: { r: AssetRef | null; projectId: string }) {
  const l = refLink(r, projectId);
  return l ? <Link className="text-brass-400" href={l.href}>{l.label}</Link> : <span className="text-zinc-600">—</span>;
}

async function attachOptions(): Promise<AttachOptions> {
  const safe = async <T,>(f: () => Promise<T[]>) => f().catch(() => [] as T[]);
  const [actors, voices, scenes, clips] = await Promise.all([safe(listActors), safe(listVoices), safe(() => listScenes()), safe(listUgcClips)]);
  return { actors: actors.map((a) => a.id), voices: voices.map((v) => ({ id: v.id, takes: v.samples.map((t) => t.file) })), scenes: scenes.map((x) => x.id), clips: clips.map((c) => c.id) };
}

function tool(f: () => { path: string; source: string }): string {
  try {
    const t = f();
    return `${t.path} (${t.source})`;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

async function shotGate(p: Project, s: Shot): Promise<GateCheck[]> {
  try {
    return (await resolveShotMedia(p, s)).checks.concat({ label: `shot ${s.id} media`, ok: true });
  } catch (e) {
    return [{ label: `shot ${s.id}`, ok: false, reason: e instanceof Error ? e.message : String(e) }];
  }
}

/** Advanced all-in-one view of a project (every control on one page). The guided steps live in story/, storyboard/, shots/, production/, render/. */
export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let p: Project;
  try {
    p = await readProject(id);
  } catch {
    notFound();
  }
  const shots = orderedShots(p);
  const gates = new Map(await Promise.all(shots.map(async (s) => [s.id, await shotGate(p, s)] as const)));
  const ctx = await loadProductionContext(p);
  const fresh = new Map(await Promise.all(shots.map(async (s) => [s.id, await shotFreshness(p, s, ctx)] as const)));
  const approvedImage = new Set((await storyboardPlan(p, shots.map((s) => s.id))).skipped.filter((x) => x.why.startsWith("approved")).map((x) => x.shotId));
  const issues = projectIssues(p);
  const cuts = effectiveCuts(p);
  const api = `/api/projects/${p.id}`;
  const { schema: _s, renders: _r, history: _h, createdAt: _c, updatedAt: _u, ...plan } = p;
  const lines = new Map(p.script.lines.map((l) => [l.id, l]));
  const options = await attachOptions();
  const sceneIds = [...new Set(shots.flatMap((s) => (s.startImage?.kind === "scene" && s.startImage.id ? [s.startImage.id] : [])))];
  const sceneFiles = new Map(await Promise.all(sceneIds.map(async (sid) => [sid, await readScene(sid).then((x) => x.image.file).catch(() => "")] as const)));

  return (
    <div className="max-w-6xl space-y-10">
      <header className="space-y-1">
                <h2 className="text-lg font-semibold text-zinc-50">All-in-one view <span className="text-sm font-normal text-zinc-500">· every control on one page; the steps above are the guided path</span></h2>
        <p className="text-sm text-zinc-400">{p.id} · {p.format.width}×{p.format.height} · {p.format.fps} fps · target {p.format.durationS}s · max cut {p.format.maxCutS}s</p>
        <nav className="flex gap-4 text-sm">{SECTIONS.map((s) => <a key={s} href={`#${s}`} className="capitalize text-brass-400">{s}</a>)}</nav>
        {issues.warnings.length ? <ul className="list-disc pl-5 text-xs text-amber-400">{issues.warnings.map((w) => <li key={w}>{w}</li>)}</ul> : null}
      </header>

      <section id="story" className="space-y-3">
        <h3 className="text-lg font-semibold text-zinc-100">Story</h3>
        <dl className="grid grid-cols-[120px_1fr] gap-x-4 gap-y-1 text-sm">
          {(["topic", "audience", "hook", "takeaway", "cta", "disclaimer"] as const).map((k) => (
            <Fragment key={k}><dt className="capitalize text-zinc-500">{k}</dt><dd className="text-zinc-300">{p.brief[k] || "—"}</dd></Fragment>
          ))}
        </dl>
        {p.brief.hookOptions.length ? (
          <div className="text-sm"><p className="text-zinc-500">Hook options</p><ol className="list-decimal pl-5 text-zinc-300">{p.brief.hookOptions.map((h) => <li key={h} className={h === p.brief.hook ? "text-emerald-300" : ""}>{h}{h === p.brief.hook ? " (chosen)" : ""}</li>)}</ol></div>
        ) : null}
        {p.brief.claims.length ? (
          <ul className="list-disc pl-5 text-sm text-zinc-300">{p.brief.claims.map((c) => <li key={c.id || c.text}>{c.id ? <span className="text-zinc-500">{c.id} </span> : null}{c.text} <span className={c.verified ? "text-emerald-400" : "text-amber-400"}>{c.verified ? "verified" : c.note || "unverified"}</span> {c.source ? <span className="text-zinc-500">({c.source})</span> : null}</li>)}</ul>
        ) : null}
        <ol className="list-decimal pl-5 text-sm text-zinc-300">{p.script.lines.map((l) => <li key={l.id}><span className="text-zinc-500">{l.id}{l.speaker ? ` · ${l.speaker}` : ""}</span> {l.narration}{l.voiceDirection ? <span className="block text-xs text-zinc-500">{l.voiceDirection}</span> : null}</li>)}</ol>
        <p className="text-xs text-zinc-500">Script approval: {p.script.approval.status}</p>
        <div className="space-y-1 rounded-lg border border-ink-700 bg-ink-900 p-3">
          <p className="text-sm text-zinc-200">Paste from the Director</p>
          <p className="text-xs text-zinc-500">Run the Director prompt (docs/06-production/DIRECTOR_PROMPT.md) in ChatGPT, then paste its STUDIO BLOCKS here. It fills the brief, hook options, claims with sources, script lines, every shot&apos;s spec and (optionally) the cut list. Existing images, clips and approvals stay; fields you edited by hand are kept.</p>
          <DirectorPaste endpoint={`${api}/director`} mode="update" />
        </div>
        <details>
          <summary className="cursor-pointer text-sm text-brass-400">Edit plan (JSON)</summary>
          <PlanEditor endpoint={api} method="PUT" initial={JSON.stringify(plan, null, 2)} />
        </details>
      </section>

      <section id="assets" className="space-y-2">
        <h3 className="text-lg font-semibold text-zinc-100">Assets</h3>
        {p.masters.length === 0 ? <p className="text-sm text-zinc-500">No locked masters yet. Add characters, voices, locations and props to the plan.</p> : (
          <ul className="text-sm text-zinc-300">{p.masters.map((m) => <li key={m.id}><span className="text-zinc-500">{m.kind}</span> {m.id}: <RefLink r={m.ref} projectId={p.id} /> {m.note}</li>)}</ul>
        )}
        <p className="text-xs text-zinc-500">Libraries: <Link className="text-brass-400" href="/actors">actors</Link> · <Link className="text-brass-400" href="/voices">voices</Link> · <Link className="text-brass-400" href="/scenes">scenes</Link> · <Link className="text-brass-400" href="/assets">asset library</Link></p>
      </section>

      <section id="storyboard" className="space-y-2">
        <h3 className="text-lg font-semibold text-zinc-100">Storyboard</h3>
        <StoryboardGenerate endpoint={`${api}/storyboard`} shots={shots.map((s) => ({ id: s.id, order: s.order, label: s.id, canGenerate: Boolean(s.recipe), approved: approvedImage.has(s.id) }))} />
        <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-4">
          {shots.map((s) => {
            const sceneFileNow = s.startImage?.kind === "scene" && s.startImage.id ? sceneFiles.get(s.startImage.id) : undefined;
            const thumb = sceneFileNow ? `/api/scenes/${s.startImage!.id}/media/${sceneFileNow}` : s.startImage?.kind === "file" ? `${api}/media/${s.startImage.file}` : null;
            const ok = (gates.get(s.id) ?? []).every((c) => c.ok);
            const f = fresh.get(s.id)!;
            return (
              <article key={s.id} className="space-y-1 rounded-lg border border-ink-700 bg-ink-900 p-2 text-xs">
                <Link href={`/projects/${p.id}/shots/${s.id}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {thumb ? <img src={thumb} alt={s.id} className="aspect-[9/16] w-full rounded object-cover" /> : <div className="flex aspect-[9/16] items-center justify-center rounded bg-ink-800 text-zinc-600">no keyframe</div>}
                </Link>
                <p className="text-zinc-200"><Link className="hover:text-brass-400" href={`/projects/${p.id}/shots/${s.id}`}>{s.order}. {s.id}</Link> · {s.durationS}s · {s.technique}</p>
                <p className="text-zinc-500">{[s.camera.size, s.camera.move].filter(Boolean).join(" · ")}{s.candidates.length > 1 ? ` · ${s.candidates.length} versions` : ""}</p>
                <p className="text-zinc-400">{s.lineIds.map((l) => lines.get(l)?.narration ?? l).join(" ") || s.beat || "—"}</p>
                {s.onScreenText ? <p className="text-zinc-500">On screen: {s.onScreenText}</p> : null}
                {f.edited.length || f.staleInUse ? <p>{f.edited.length ? <span className="text-sky-300">edited: {f.edited.join(", ")} </span> : null}{f.staleInUse ? <span className="text-red-400">stale: made from older inputs (prompt, locks, references or recipe)</span> : null}</p> : null}
                <p className={ok ? "text-emerald-400" : "text-amber-400"}>{ok ? "ready for edit" : "not ready"}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section id="generate" className="space-y-3">
        <h3 className="text-lg font-semibold text-zinc-100">Generate</h3>
        <p className="text-xs text-zinc-500">One GPU job at a time. Dry runs show the exact graph and gate result without touching ComfyUI. Keyframes become scene versions (approve them on the scene page); talking clips become clip records; B-roll takes are approved here.</p>
        <ReviewerField />
        {shots.map((s) => {
          const take = selectedTake(s);
          return (
            <div key={s.id} className="space-y-2 rounded-lg border border-ink-700 bg-ink-900 p-3 text-sm">
              <p className="text-zinc-200"><Link className="text-brass-400" href={`/projects/${p.id}/shots/${s.id}`}>{s.order}. {s.id}</Link> <span className="text-zinc-500">{s.technique} · actor {s.refs.characterId ? <Link className="text-brass-400" href={`/actors/${s.refs.characterId}`}>{s.refs.characterId}</Link> : "—"} · voice {s.refs.voiceId ?? "—"} · recipe {s.recipe?.id ?? "—"}{s.technique === "broll-i2v" ? ` · motion ${resolveBrollRecipe(s.motionRecipeId)}` : ""} · start <RefLink r={s.startImage} projectId={p.id} /> · audio <RefLink r={s.audio} projectId={p.id} /></span></p>
              <AttachForm endpoint={`${api}/shots/${s.id}/attach`} options={options} />
              <div className="flex flex-wrap gap-2">
                {s.recipe ? <><ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "keyframe", dryRun: true }} label="Dry-run keyframe" /><ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "keyframe" }} label="Generate keyframe" /></> : null}
                {s.technique === "talking" ? <><ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "clip", dryRun: true }} label="Dry-run clip" /><ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "clip" }} label="Generate clip" /></> : null}
                {s.technique === "broll-i2v" ? BROLL_RECIPES.map((r) => <Fragment key={r}><ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "clip", dryRun: true, recipeId: r }} label={`Dry-run ${r}`} /><ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "clip", recipeId: r }} label={`Generate ${r}`} /></Fragment>) : null}
              </div>
              {s.candidates.length ? <p className="text-xs text-zinc-400">Keyframes: {s.candidates.map((c) => `${c.takeId} (v${c.version}${c.experimental ? ", experimental" : ""})`).join(", ")}</p> : null}
              {s.takes.length ? (
                <ul className="text-xs text-zinc-400">
                  {s.takes.map((t) => (
                    <li key={t.takeId} className="flex items-center gap-2">
                      <span className={t.takeId === s.selectedTakeId ? "text-emerald-400" : ""}>{t.takeId}{t.takeId === s.selectedTakeId ? " (selected)" : ""}</span>
                      {fresh.get(s.id)!.takes[t.takeId] === "stale" ? <span className="text-red-400">stale</span> : null}
                      <RefLink r={t} projectId={p.id} />
                      {t.takeId !== s.selectedTakeId ? <ActionButton endpoint={`${api}/shots/${s.id}/review`} body={{ selectTakeId: t.takeId }} label="Use this take" /> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              {take?.kind === "file" ? (
                <div className="flex gap-2">
                  <span className="text-xs text-zinc-500">Shot approval: {s.approval.status}</span>
                  <ActionButton endpoint={`${api}/shots/${s.id}/review`} body={{ decision: "approve" }} label="Approve take" needsReviewer />
                  <ActionButton endpoint={`${api}/shots/${s.id}/review`} body={{ decision: "reject" }} label="Reject take" needsReviewer />
                </div>
              ) : null}
              <GateStatus checks={gates.get(s.id) ?? []} label="Ready for the edit" />
            </div>
          );
        })}
      </section>

      <section id="editor" className="space-y-3">
        <h3 className="text-lg font-semibold text-zinc-100">Editor</h3>
        <ol className="list-decimal pl-5 text-sm text-zinc-300">
          {cuts.map((c, i) => <li key={`${c.shotId}-${i}`}>{c.shotId} · in {c.inS}s · {c.durationS}s{c.zoom[0] !== 1 || c.zoom[1] !== 1 ? ` · zoom ${c.zoom.join("→")}` : ""}{c.focusTo ? ` · pan ${c.focus.join(",")}→${c.focusTo.join(",")}` : ""}{c.text ? ` · “${c.text}”` : ""}</li>)}
        </ol>
        <p className="text-xs text-zinc-500">{p.edit.cuts.length ? "Explicit cuts from the plan." : "No cuts in the plan: one full cut per shot."} Audio: {p.edit.audio.length ? `${p.edit.audio.length} placements` : "each shot's audio at its first cut"}. One ffmpeg encode; unapproved inputs only in previews. Output is checked with ffprobe, a full decode and a loudness pass.</p>
        <p className="text-xs text-zinc-600">ffmpeg: {tool(resolveFfmpeg)} · ffprobe: {tool(resolveFfprobe)}</p>
        <div className="flex gap-2">
          <ActionButton endpoint={`${api}/render`} body={{ dryRun: true, preview: true }} label="Dry-run render" />
          <ActionButton endpoint={`${api}/render`} body={{ preview: true }} label="Render preview" />
          <ActionButton endpoint={`${api}/render`} body={{}} label="Render final" />
        </div>
        {p.renders.length ? (
          <ul className="space-y-3">
            {[...p.renders].reverse().map((r) => (
              <li key={r.version} className="space-y-1">
                <video controls preload="metadata" src={`${api}/media/${r.file}`} className="w-full max-w-xs rounded-xl border border-ink-700 bg-black" />
                <p className="text-xs text-zinc-500">v{r.version}{r.preview ? " · preview" : ""} · {r.at} · sha {r.sha256.slice(0, 12)} · <a className="text-brass-400" href={`${api}/media/${r.file}`} download>download</a> · <a className="text-brass-400" href={`${api}/media/${r.edlFile}`}>EDL</a></p>
                {r.validation ? (
                  <ul className="text-xs">{r.validation.checks.map((c) => <li key={c.label} className={c.ok ? "text-emerald-400" : "text-red-400"}>{c.ok ? "✓" : "✗"} {c.label}: <span className="text-zinc-400">{c.detail}</span></li>)}</ul>
                ) : null}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-zinc-500">No renders yet.</p>}
      </section>
    </div>
  );
}
