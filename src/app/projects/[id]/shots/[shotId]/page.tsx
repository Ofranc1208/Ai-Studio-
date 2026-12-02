import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, ReviewerField } from "@/components/project-actions";
import { GateStatus } from "@/components/review/gate-status";
import { CompareVersions, ShotEditor, type VersionItem } from "@/components/shot-editor";
import { candidateInUse, KEYFRAME_RECIPES } from "@/lib/projects/edit-shot";
import { shotFreshness } from "@/lib/projects/freshness";
import { resolveShotMedia } from "@/lib/projects/refs";
import { TECHNIQUES, type Project, type Shot, type Take } from "@/lib/projects/schema";
import { effectiveCuts, orderedShots, selectedTake } from "@/lib/projects/shots";
import { readProject } from "@/lib/projects/store";
import type { GateCheck } from "@/lib/quality/approval";
import { readScene } from "@/lib/scenes/store";

export const dynamic = "force-dynamic";

const candSrc = (projectId: string, c: Take) => (c.kind === "scene" ? `/api/scenes/${c.id}/media/${c.file}` : `/api/projects/${projectId}/media/${c.file}`);

async function sceneInfo(s: Shot): Promise<{ sha: string | null; file: string | null; approval: string | null; version: number | null }> {
  if (s.startImage?.kind !== "scene" || !s.startImage.id) return { sha: null, file: null, approval: null, version: null };
  try {
    const sc = await readScene(s.startImage.id);
    return { sha: sc.image.sha256, file: sc.image.file, approval: sc.approval.status, version: sc.version };
  } catch {
    return { sha: null, file: null, approval: null, version: null };
  }
}

async function gate(p: Project, s: Shot): Promise<GateCheck[]> {
  try {
    return (await resolveShotMedia(p, s)).checks;
  } catch (e) {
    return [{ label: s.id, ok: false, reason: e instanceof Error ? e.message : String(e) }];
  }
}

/** One storyboard shot: edit its prompt and camera, regenerate only its image, compare versions, choose one. */
export default async function ShotPage({ params }: { params: Promise<{ id: string; shotId: string }> }) {
  const { id, shotId } = await params;
  let p: Project;
  try {
    p = await readProject(id);
  } catch {
    notFound();
  }
  const shots = orderedShots(p);
  const i = shots.findIndex((s) => s.id === shotId);
  if (i < 0) notFound();
  const s = shots[i]!;
  const api = `/api/projects/${p.id}`;
  const sc = await sceneInfo(s);
  const current = s.startImage?.kind === "scene" && sc.file ? `/api/scenes/${s.startImage.id}/media/${sc.file}` : s.startImage?.kind === "file" ? `${api}/media/${s.startImage.file}` : null;
  const versions: VersionItem[] = s.candidates.map((c) => ({ takeId: c.takeId, label: `${c.takeId}${c.version ? ` · v${c.version}` : ""}${c.seed != null ? ` · seed ${c.seed}` : ""}`, src: candSrc(p.id, c), inUse: candidateInUse(s, c, sc.sha) }));
  const cuts = effectiveCuts(p).map((c, n) => ({ ...c, n: n + 1 })).filter((c) => c.shotId === s.id);
  const lines = p.script.lines.filter((l) => s.lineIds.includes(l.id));
  const checks = await gate(p, s);
  const fresh = await shotFreshness(p, s);
  const claims = p.brief.claims.filter((c) => c.id && s.claimIds.includes(c.id));
  const nav = (o: Shot | undefined, label: string) => (o ? <Link className="text-brass-400" href={`/projects/${p.id}/shots/${o.id}`}>{label} {o.id}</Link> : <span className="text-zinc-600">{label}</span>);

  return (
    <div className="max-w-6xl space-y-6">
      <header className="space-y-1">
        <p className="text-xs text-zinc-500"><Link href={`/projects/${p.id}#storyboard`} className="text-brass-400">{p.displayName}</Link> · shot {s.order} of {shots.length}</p>
        <h2 className="text-2xl font-semibold text-zinc-50">{s.order}. {s.id}</h2>
        <p className="text-sm text-zinc-400">{s.technique} · {s.durationS}s · {s.beat}</p>
        <p className="flex gap-4 text-xs">{nav(shots[i - 1], "←")}{nav(shots[i + 1], "→")}</p>
      </header>
      <div className="grid gap-6 md:grid-cols-[minmax(0,360px)_1fr]">
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {current ? <a href={current} target="_blank" rel="noreferrer"><img src={current} alt={s.id} className="w-full rounded-xl border border-ink-700" /></a> : <div className="flex aspect-[9/16] items-center justify-center rounded-xl bg-ink-800 text-zinc-600">no image yet</div>}
          {s.technique === "graphic" && selectedTake(s)?.kind === "file" ? (
            <div className="space-y-1">
              <video src={`${api}/media/${selectedTake(s)!.file}`} controls loop muted autoPlay playsInline className="w-full rounded-xl border border-ink-700" />
              <p className="text-xs text-zinc-500">Animated card in use: {selectedTake(s)!.file} (the image above is its poster frame)</p>
            </div>
          ) : null}
          <p className="text-xs text-zinc-500">
            In use: {s.startImage ? (s.startImage.kind === "scene" ? <Link className="text-brass-400" href={`/scenes/${s.startImage.id}`}>scene {s.startImage.id} v{sc.version} · {sc.approval}</Link> : s.startImage.file) : "—"}
          </p>
          {lines.length ? <div className="text-xs text-zinc-300">{lines.map((l) => <p key={l.id}><span className="text-zinc-500">{l.id}</span> {l.narration}</p>)}</div> : null}
          {cuts.length ? <ul className="text-xs text-zinc-400">{cuts.map((c) => <li key={c.n}>cut {c.n}: {c.durationS}s · zoom {c.zoom.join("→")} · focus {c.focus.join(",")}{c.focusTo ? ` → ${c.focusTo.join(",")} (pan)` : ""}{c.text ? ` · “${c.text.replace(/\n/g, " / ")}”` : ""}</li>)}</ul> : null}
          {claims.length ? <ul className="text-xs text-zinc-400">{claims.map((c) => <li key={c.id}><span className="text-zinc-500">{c.id}</span> {c.text} <span className="text-zinc-600">({c.source || "no source"})</span></li>)}</ul> : null}
          {s.continuity.mustKeep.length || s.continuity.mustNotAppear.length ? <p className="text-xs text-zinc-500">{s.continuity.mustKeep.length ? `Keep: ${s.continuity.mustKeep.join("; ")}. ` : ""}{s.continuity.mustNotAppear.length ? `Never: ${s.continuity.mustNotAppear.join("; ")}.` : ""}</p> : null}
          {fresh.staleInUse ? <p className="text-xs text-red-400">The image or clip in use was made from an older prompt or input. Regenerate, or reset the edited fields.</p> : null}
          <GateStatus checks={checks} label="Ready for the edit" />
        </div>
        <div className="space-y-4">
          <ShotEditor key={p.updatedAt} edited={fresh.edited} hasDirector={Boolean(s.director)} endpoint={`${api}/shots/${s.id}`} techniques={TECHNIQUES} recipes={KEYFRAME_RECIPES} initial={{ beat: s.beat, durationS: s.durationS, technique: s.technique, onScreenText: s.onScreenText, camera: { size: s.camera.size, angle: s.camera.angle, move: s.camera.move }, imagePrompt: s.imagePrompt, negativePrompt: s.negativePrompt, motionPrompt: s.motionPrompt, notes: s.notes, recipe: s.recipe }} />
          {s.recipe ? (
            <div className="flex flex-wrap items-start gap-2">
              <ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "keyframe", dryRun: true }} label="Dry-run this image" />
              <ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "keyframe" }} label="Regenerate this image only (GPU)" />
              <span className="text-xs text-zinc-500">Uses the saved prompt, recipe {s.recipe.id} and seed. A new version is added; earlier versions stay.</span>
            </div>
          ) : <p className="text-xs text-zinc-500">No model recipe: this shot&apos;s image is a file (graphic or existing still).</p>}
        </div>
      </div>
      <section className="space-y-2">
        <h3 className="text-lg font-semibold text-zinc-100">Versions ({s.candidates.length})</h3>
        <ReviewerField />
        <CompareVersions items={versions} />
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {s.candidates.map((c, k) => (
            <figure key={c.takeId} className={`space-y-1 rounded-lg border p-2 text-xs ${versions[k]!.inUse ? "border-emerald-500" : "border-ink-700"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={versions[k]!.src} alt={c.takeId} className="aspect-[9/16] w-full rounded object-cover" />
              <figcaption className="space-y-1 text-zinc-400">
                <p className="text-zinc-200">{versions[k]!.label}</p>
                <p>{c.recipeId ?? "existing file"} · {c.at.slice(0, 16)}{fresh.candidates[c.takeId] === "stale" ? <span className="ml-1 text-red-400">stale (older prompt)</span> : fresh.candidates[c.takeId] === "fresh" ? <span className="ml-1 text-emerald-500">current prompt</span> : null}</p>
                {c.note ? <details><summary className="cursor-pointer">prompt</summary><p className="whitespace-pre-wrap">{c.note}</p></details> : null}
                {versions[k]!.inUse ? <p className="text-emerald-400">in use</p> : <ActionButton endpoint={`${api}/shots/${s.id}/use`} body={{ takeId: c.takeId }} label="Use this one" needsReviewer />}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
