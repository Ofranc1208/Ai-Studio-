import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, ReviewerField } from "@/components/project-actions";
import { MadeWithList, type MadeWithItem } from "@/components/made-with";
import { FinishButton, FinishedList } from "@/components/finish-button";
import { ReplaceImage } from "@/components/replace-image";
import { ShotStory } from "@/components/shot-story";
import { LINK_LABEL, SHOT_LINKS } from "@/lib/production/contract";
import { loadFacts } from "@/lib/production/plan";
import { resolveShot } from "@/lib/production/resolve";
import { finishedItems } from "@/lib/scenes/finish";
import { GateStatus } from "@/components/review/gate-status";
import { ReviewPanel } from "@/components/review/review-panel";
import { CompareVersions, ShotEditor, type VersionItem } from "@/components/shot-editor";
import { audioChip, Chip, clipChip, imageChip, Panel, TECHNIQUE_LABEL } from "@/components/ui";
import { candidateInUse, KEYFRAME_RECIPES } from "@/lib/projects/edit-shot";
import { shotFreshness } from "@/lib/projects/freshness";
import { resolveShotMedia } from "@/lib/projects/refs";
import { TECHNIQUES, type Project, type Shot, type Take } from "@/lib/projects/schema";
import { effectiveCuts, orderedShots, selectedTake } from "@/lib/projects/shots";
import type { GateCheck } from "@/lib/quality/approval";
import { loadSceneContext, requiredSceneChecks, sceneChecks } from "@/lib/scenes/approval";
import { readScene } from "@/lib/scenes/store";
import { loadProgress, loadProject } from "../../data";

export const dynamic = "force-dynamic";

const candSrc = (projectId: string, c: Take) => (c.kind === "scene" ? `/api/scenes/${c.id}/media/${c.file}` : `/api/projects/${projectId}/media/${c.file}`);

async function gate(p: Project, s: Shot): Promise<GateCheck[]> {
  try {
    return (await resolveShotMedia(p, s)).checks;
  } catch (e) {
    return [{ label: s.id, ok: false, reason: e instanceof Error ? e.message : String(e) }];
  }
}

/** Step 3 · Shot review: the image large, approve it, edit the prompt, regenerate this shot only, compare versions. */
export default async function ShotPage({ params }: { params: Promise<{ id: string; shotId: string }> }) {
  const { id, shotId } = await params;
  const p = await loadProject(id);
  const g = await loadProgress(id);
  const shots = orderedShots(p);
  const i = shots.findIndex((s) => s.id === shotId);
  if (i < 0) notFound();
  const s = shots[i]!;
  const st = g.shots.find((x) => x.id === s.id)!;
  const api = `/api/projects/${p.id}`;
  const scene = s.startImage?.kind === "scene" && s.startImage.id ? await readScene(s.startImage.id).catch(() => null) : null;
  const sceneCtx = scene ? await loadSceneContext(scene) : null;
  const current = st.thumb;
  const versions: VersionItem[] = s.candidates.map((c) => ({ takeId: c.takeId, label: `${c.takeId}${c.version ? ` · v${c.version}` : ""}${c.seed != null ? ` · seed ${c.seed}` : ""}`, src: candSrc(p.id, c), inUse: candidateInUse(s, c, scene?.image.sha256 ?? null) }));
  const cuts = effectiveCuts(p).map((c, n) => ({ ...c, n: n + 1 })).filter((c) => c.shotId === s.id);
  const lines = p.script.lines.filter((l) => s.lineIds.includes(l.id));
  const checks = await gate(p, s);
  const facts = await loadFacts(p);
  const fresh = await shotFreshness(p, s, facts);
  const resolved = resolveShot(p, s, facts);
  const claims = p.brief.claims.filter((c) => c.id && s.claimIds.includes(c.id));
  const prev = shots[i - 1];
  const next = shots[i + 1];
  const nextToReview = g.shots.slice(i + 1).find((x) => x.image !== "approved") ?? g.shots.slice(0, i).find((x) => x.image !== "approved");
  const take = selectedTake(s);
  const reviewedCount = g.shots.filter((x) => x.image === "approved").length;
  // How each version and clip was made: the keyframe versions, then the clip takes. The one in use is shown first.
  const madeItems: MadeWithItem[] = [
    ...s.candidates.map((c, k) => ({
      id: c.takeId,
      label: `Image ${versions[k]!.label.split(" · ")[0]}${versions[k]!.inUse ? " (in use)" : ""}`,
      lookup: c.kind === "scene"
        ? { promptId: c.promptId, root: "scenes" as const, rel: `${c.id}/${c.file}`, graphRel: c.version ? `${c.id}/scene_v${c.version}.workflow.api.json` : undefined, label: `Keyframe: ${s.id} ${c.takeId}` }
        : { promptId: c.promptId, root: "projects" as const, rel: `${p.id}/${c.file}`, label: `Keyframe: ${s.id} ${c.takeId}` },
    })),
    ...s.takes.map((t) => ({
      id: t.takeId,
      label: `Clip ${t.takeId}${t.takeId === s.selectedTakeId ? " (in use)" : ""}`,
      lookup: t.kind === "ugc" && t.id
        ? { promptId: t.promptId, root: "ugc" as const, graphRel: `${t.id}/workflow.api.json`, label: `Clip: ${s.id} ${t.takeId}` }
        : { promptId: t.promptId, root: "projects" as const, graphRel: `${p.id}/shots/${s.id}/${t.takeId}.workflow.api.json`, label: `Clip: ${s.id} ${t.takeId}` },
    })),
  ];
  const madeFirst = s.candidates.find((c, k) => versions[k]!.inUse)?.takeId ?? take?.takeId;

  return (
    <div className="space-y-5">
      {/* Film strip: every shot, current highlighted, dot = image state. */}
      <div className="panel p-2">
        <div className="flex items-center justify-between px-2 pb-2 text-xs text-zinc-500">
          <span>Shot {i + 1} of {shots.length} · {reviewedCount}/{shots.length} images approved</span>
          <span className="flex gap-3"><Dot c="bg-emerald-400" /> approved <Dot c="bg-amber-400" /> to review <Dot c="bg-zinc-600" /> no image</span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {g.shots.map((x) => (
            <Link key={x.id} href={`/projects/${p.id}/shots/${x.id}`} title={`${x.order}. ${x.id}`} className={`relative w-12 shrink-0 overflow-hidden rounded-md border-2 ${x.id === s.id ? "border-brass-400" : "border-transparent opacity-70 hover:opacity-100"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {x.thumb ? <img src={x.thumb} alt="" loading="lazy" className="aspect-[9/16] w-full object-cover" /> : <div className="aspect-[9/16] w-full bg-ink-800" />}
              <span className={`absolute bottom-0.5 right-0.5 h-2 w-2 rounded-full ring-1 ring-black ${x.image === "approved" ? "bg-emerald-400" : x.image === "draft" ? "bg-amber-400" : "bg-zinc-600"}`} />
              <span className="absolute left-0.5 top-0.5 rounded bg-black/60 px-0.5 text-[9px] font-bold text-white">{x.order}</span>
            </Link>
          ))}
        </div>
      </div>

      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-semibold text-zinc-50"><span className="mr-2 tabular-nums text-brass-400">{String(s.order).padStart(2, "0")}</span>{s.id}</h2>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Chip tone="brass">{TECHNIQUE_LABEL[s.technique]}</Chip><Chip>{s.durationS}s</Chip>{imageChip(st.image)}{audioChip(st.audio)}{clipChip(st.clip)}
            {fresh.staleInUse ? <Chip tone="bad">stale: older inputs</Chip> : null}{fresh.edited.length ? <Chip tone="info">edited: {fresh.edited.join(", ")}</Chip> : null}
          </div>
        </div>
        <div className="flex gap-2">
          {prev ? <Link className="btn-secondary" href={`/projects/${p.id}/shots/${prev.id}`}>← Prev</Link> : null}
          {next ? <Link className="btn-secondary" href={`/projects/${p.id}/shots/${next.id}`}>Next →</Link> : null}
          {nextToReview ? <Link className="btn-primary hover:text-ink-950" href={`/projects/${p.id}/shots/${nextToReview.id}`}>Next to review ({nextToReview.order})</Link> : null}
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-ink-700 bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {current ? <a href={current} target="_blank" rel="noreferrer"><img src={current} alt={s.id} className="w-full" /></a> : <div className="grid aspect-[9/16] place-items-center text-sm text-zinc-600">No image yet. Generate it below or from the storyboard.</div>}
          </div>
          {s.technique === "graphic" && take?.kind === "file" ? (
            <div className="space-y-1">
              <video src={`${api}/media/${take.file}`} controls loop muted autoPlay playsInline className="w-full rounded-2xl border border-ink-700" />
              <p className="text-xs text-zinc-500">Animated card in use: {take.file} (the image above is its poster frame)</p>
            </div>
          ) : null}
          <Panel title="In the video">
            <div className="space-y-2 text-xs">
              <p className="text-zinc-400">{s.beat || "—"}</p>
              {lines.map((l) => <p key={l.id} className="rounded-lg bg-ink-950 px-2.5 py-2 text-sm text-zinc-100"><span className="mr-2 text-xs text-zinc-500">{l.id}</span>“{l.narration}”</p>)}
              {s.onScreenText ? <p className="text-zinc-300"><span className="text-zinc-500">On screen:</span> {s.onScreenText}</p> : null}
              {cuts.length ? <ul className="text-zinc-400">{cuts.map((c) => <li key={c.n}>Cut {c.n}: {c.durationS}s · zoom {c.zoom.join("→")}{c.focusTo ? " · pan" : ""}{c.text ? ` · “${c.text.replace(/\n/g, " / ")}”` : ""}</li>)}</ul> : <p className="text-zinc-500">Not in the cut list.</p>}
              {claims.length ? <ul className="text-zinc-400">{claims.map((c) => <li key={c.id}><span className="text-zinc-500">{c.id}</span> {c.text} <span className="text-zinc-600">({c.source || "no source"})</span></li>)}</ul> : null}
              {s.continuity.mustKeep.length || s.continuity.mustNotAppear.length ? <p className="text-zinc-500">{s.continuity.mustKeep.length ? `Keep: ${s.continuity.mustKeep.join("; ")}. ` : ""}{s.continuity.mustNotAppear.length ? `Never: ${s.continuity.mustNotAppear.join("; ")}.` : ""}</p> : null}
            </div>
          </Panel>
          <GateStatus checks={checks} label="Ready for the final edit" />
        </div>

        <div className="space-y-5">
          <Panel title="Approve" subtitle="Your decision. Approval is pinned to this exact file; regenerating needs a new approval.">
            {scene && sceneCtx ? (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2 text-xs">
                  <p className="text-zinc-400">Scene <Link className="text-brass-400" href={`/scenes/${scene.id}`}>{scene.id}</Link> · v{scene.version} · {scene.approval.status.replace(/_/g, " ")}{scene.experimental ? " · experimental" : ""}</p>
                  <GateStatus checks={sceneChecks(sceneCtx)} label="Scene approval" />
                  {scene.qc.evidence.length === 0 && scene.actorId ? <p className="text-amber-300">Needs a master-vs-still comparison before approval (open the scene record to add it).</p> : null}
                </div>
                <ReviewPanel title="Owner review" endpoint={`/api/scenes/${scene.id}/review`} ownerChecks={requiredSceneChecks(scene)} current={scene.qc.checks} notes={scene.approval.notes} experimental={scene.experimental} promoteEndpoint={`/api/scenes/${scene.id}/promote`} />
              </div>
            ) : s.startImage?.kind === "file" ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-zinc-400">Image: <span className="text-zinc-200">{st.image === "approved" ? "approved" : st.image === "draft" ? "waiting for your decision" : "no image"}</span></span>
                <ReviewerField />
                <ActionButton endpoint={`${api}/shots/${s.id}/review`} body={{ decision: "approve", target: "image" }} label="Approve" needsReviewer />
                <ActionButton endpoint={`${api}/shots/${s.id}/review`} body={{ decision: "reject", target: "image" }} label="Reject" needsReviewer />
              </div>
            ) : <p className="text-sm text-zinc-500">Nothing to approve until the shot has an image.</p>}
          </Panel>

          {madeItems.length ? (
            <Panel title="How this was made" subtitle="The recipe, prompt, seed and the pictures that went in, and what each one did. Spot a flaw here, or open the exact graph in ComfyUI to fix it.">
              <MadeWithList items={madeItems} initialId={madeFirst} />
            </Panel>
          ) : null}

          <Panel title="Prompt & camera" subtitle="Edits save to this shot only. “Reset to Director” restores a field from the last Director import.">
            <ShotEditor key={p.updatedAt} edited={fresh.edited} hasDirector={Boolean(s.director)} endpoint={`${api}/shots/${s.id}`} techniques={TECHNIQUES} recipes={KEYFRAME_RECIPES} initial={{ beat: s.beat, durationS: s.durationS, technique: s.technique, onScreenText: s.onScreenText, camera: { size: s.camera.size, angle: s.camera.angle, move: s.camera.move }, imagePrompt: s.imagePrompt, negativePrompt: s.negativePrompt, motionPrompt: s.motionPrompt, movement: s.movement, notes: s.notes, recipe: s.recipe }} />
            <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-ink-700 pt-4">
              {s.recipe ? (
                <>
                  <ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "keyframe" }} label="↻ Regenerate this image (GPU)" />
                  <ActionButton endpoint={`${api}/shots/${s.id}/generate`} body={{ step: "keyframe", dryRun: true }} label="Dry run" />
                  <span className="text-xs text-zinc-500">Recipe {s.recipe.id}, saved prompt and seed. Adds a new version; nothing is replaced.</span>
                </>
              ) : <p className="text-xs text-zinc-500">No model recipe: this shot&apos;s image is a designed file (graphic or existing still).</p>}
            </div>
          </Panel>

          <Panel title="Scene & continuity" subtitle="Which story scene this shot is in, how it follows the shot before, and where everything is at its first and last frame. These feed the image and motion prompts and the reference images.">
            <ShotStory
              key={p.updatedAt}
              endpoint={`${api}/shots/${s.id}`}
              view={{ sceneId: s.sceneId, link: s.link, role: s.role, performance: s.performance, clipS: s.clipS, start: s.state.start, end: s.state.end, resolvedStart: resolved.start, inherited: resolved.inherited, previous: resolved.previous ? { shotId: resolved.previous.shotId, end: resolved.previous.end } : null, issues: resolved.issues }}
              options={{ scenes: p.storyScenes.map((x) => ({ id: x.id, title: x.title, masterShotId: x.masterShotId })), links: SHOT_LINKS.map((l) => ({ id: l, label: LINK_LABEL[l] })), props: p.continuity.props.map((x) => ({ id: x.id, name: x.name })), durationS: s.durationS }}
            />
          </Panel>

          {scene ? (
            <Panel title="Finish: Kandinsky 2x" subtitle="Optional final step: a sharper 2x copy of the image in use (Kandinsky ImageSR 2.0, MIT). It is a new file; the shot image, its approval and its clips are unchanged. Runs only when the GPU is idle.">
              <div className="space-y-2">
                <FinishButton sceneId={scene.id} />
                <FinishedList sceneId={scene.id} items={finishedItems(scene.finishes)} />
              </div>
            </Panel>
          ) : null}

          <Panel title="Use your own picture" subtitle="Upload a PNG, JPG or WEBP (or drop it here), or pick one from the library. It is fitted to this shot's size and added as a new version; the others are kept. Clips made from the old picture are marked out of date.">
            <ReplaceImage endpoint={`${api}/shots/${s.id}/image`} dropTarget />
          </Panel>

          <Panel title={`Versions (${s.candidates.length})`} subtitle="Compare any two side by side; “Use this one” switches the shot to that version.">
            <CompareVersions items={versions} />
            {s.candidates.length ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {s.candidates.map((c, k) => (
                  <figure key={c.takeId} className={`space-y-1 rounded-xl border p-1.5 text-xs ${versions[k]!.inUse ? "border-emerald-500" : "border-ink-700"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={versions[k]!.src} alt={c.takeId} loading="lazy" className="aspect-[9/16] w-full rounded-lg object-cover" />
                    <figcaption className="space-y-1 px-0.5 text-zinc-400">
                      <p className="text-zinc-200">{versions[k]!.label}</p>
                      <p>{fresh.candidates[c.takeId] === "stale" ? <span className="text-red-300">older prompt</span> : fresh.candidates[c.takeId] === "fresh" ? <span className="text-emerald-400">current prompt</span> : <span>{c.source === "upload" ? "uploaded by you" : c.source === "library" ? "from the library" : c.recipeId ?? "original file"}</span>}</p>
                      {versions[k]!.inUse ? <p className="font-medium text-emerald-300">● in use</p> : <ActionButton endpoint={`${api}/shots/${s.id}/use`} body={{ takeId: c.takeId }} label="Use this one" needsReviewer />}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : null}
            {s.candidates.some((c, k) => !versions[k]!.inUse) ? <div className="mt-3"><ReviewerField /></div> : null}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Dot({ c }: { c: string }) {
  return <span className={`mr-1 inline-block h-2 w-2 rounded-full ${c}`} />;
}
