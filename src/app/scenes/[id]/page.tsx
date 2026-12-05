import Link from "next/link";
import { notFound } from "next/navigation";
import { loadSceneContext, requiredSceneChecks, sceneChecks } from "@/lib/scenes/approval";
import { scenePromotionChecks } from "@/lib/scenes/promote";
import { readScene } from "@/lib/scenes/store";
import { FinishButton, FinishedList } from "@/components/finish-button";
import { MadeWith } from "@/components/made-with";
import { finishedItems } from "@/lib/scenes/finish";
import { GateStatus } from "@/components/review/gate-status";
import { RequestForm } from "@/components/review/request-form";
import { ReviewPanel } from "@/components/review/review-panel";

export const dynamic = "force-dynamic";

/** One scene: master vs still side by side (click = original file), metadata, evidence, review, regeneration. */
export default async function SceneDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let scene;
  try {
    scene = await readScene(id);
  } catch {
    notFound();
  }
  const ctx = await loadSceneContext(scene);
  const gate = sceneChecks(ctx);
  const promotion = scene.experimental ? await scenePromotionChecks(ctx) : null;
  const stillUrl = `/api/scenes/${scene.id}/media/${scene.image.file}`;
  const masterFile = scene.actorRef?.file ?? null;
  const masterUrl = scene.actorId && masterFile ? `/api/actors/${scene.actorId}/media/${masterFile}` : null;
  const masterChanged = Boolean(ctx.actor && masterFile && ctx.actor.references.masterPortrait !== masterFile);
  const g = scene.generation;

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-wide text-zinc-500"><Link href="/scenes" className="text-brass-400">Scenes</Link> · {scene.projectId ?? "no project"}</p>
        <h2 className="text-2xl font-semibold text-zinc-50">{scene.displayName}</h2>
        <p className="text-sm text-zinc-400">{scene.id} · v{scene.version} · {scene.kind} · {scene.approval.status}{scene.experimental ? " · experimental" : ""}</p>
        {scene.description ? <p className="mt-1 text-sm text-zinc-400">{scene.description}</p> : null}
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        {masterUrl ? (
          <figure className="space-y-1">
            <figcaption className="text-xs text-zinc-500">Master portrait ({scene.actorId} · {masterFile}) — click for full resolution</figcaption>
            <a href={masterUrl} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={masterUrl} alt="Master portrait" className="max-h-[80vh] w-full rounded-xl border border-ink-700 bg-black object-contain" />
            </a>
            {masterChanged ? <p className="text-xs text-amber-400">The actor&apos;s current master is {ctx.actor?.references.masterPortrait}; this still was made against an older one.</p> : null}
          </figure>
        ) : (
          <p className="text-sm text-zinc-500">B-roll scene: no actor reference.</p>
        )}
        <figure className="space-y-1">
          <figcaption className="text-xs text-zinc-500">Scene v{scene.version} ({scene.image.width}×{scene.image.height}) — click for full resolution</figcaption>
          <a href={stillUrl} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stillUrl} alt={scene.displayName} className="max-h-[80vh] w-full rounded-xl border border-ink-700 bg-black object-contain" />
          </a>
        </figure>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <GateStatus checks={gate} />
          {scene.pendingRegeneration ? (
            <p className="rounded-lg border border-brass-500 px-3 py-2 text-sm text-brass-400">
              Regeneration requested by {scene.pendingRegeneration.by} for v{scene.pendingRegeneration.version}: {scene.pendingRegeneration.notes || "no notes"}. Upload the new still to /api/scenes/{scene.id}/image.
            </p>
          ) : null}
          <section className="rounded-xl border border-ink-700 bg-ink-900 p-4 text-sm space-y-1">
            <p><span className="text-zinc-500">Model / recipe:</span> {g.modelId} / {g.recipeId ?? "—"} {g.recipeVersion ?? ""}</p>
            <p><span className="text-zinc-500">Seed:</span> {g.seed ?? "—"} · <span className="text-zinc-500">Identity method:</span> {g.identityMethod || "—"}</p>
            <p className="whitespace-pre-wrap"><span className="text-zinc-500">Prompt:</span> {g.prompt || "—"}</p>
            <p className="break-all text-xs text-zinc-500">sha256 {scene.image.sha256}</p>
            {g.workflowFile ? <p><a className="text-brass-400" href={`/api/scenes/${scene.id}/media/${g.workflowFile}`} target="_blank" rel="noreferrer">Workflow JSON</a></p> : null}
            <MadeWith lookup={{ promptId: typeof g.settings.promptId === "string" ? g.settings.promptId : null, root: "scenes", rel: `${scene.id}/${scene.image.file}`, graphRel: g.workflowFile ?? undefined, label: `Scene still: ${scene.displayName}` }} />
          </section>
          <section className="space-y-2 rounded-xl border border-ink-700 bg-ink-900 p-4 text-sm">
            <p className="text-zinc-500">Finished files (Kandinsky ImageSR 2.0, MIT, x2). New files beside the still; this still and its approval are not changed.</p>
            <FinishButton sceneId={scene.id} />
            <FinishedList sceneId={scene.id} items={finishedItems(scene.finishes)} />
          </section>
          <section className="text-sm">
            <p className="text-zinc-500">Comparison evidence</p>
            {scene.qc.evidence.length === 0 ? <p className="text-zinc-500">None yet — approval needs a master-vs-still comparison (POST /api/scenes/{scene.id}/evidence).</p> : null}
            <ul>{scene.qc.evidence.map((f) => <li key={f}><a className="text-brass-400" href={`/api/scenes/${scene.id}/media/${f}`} target="_blank" rel="noreferrer">{f}</a></li>)}</ul>
          </section>
          <section>
            <p className="text-sm text-zinc-500">History</p>
            <ul className="text-xs text-zinc-400">{scene.history.map((h, i) => <li key={i}>{h.at} — {h.event}{h.detail ? ` (${h.detail})` : ""}</li>)}</ul>
          </section>
        </div>
        <div className="space-y-6 rounded-xl border border-ink-700 bg-ink-900 p-4">
          <ReviewPanel
            title="Scene review (judge at full resolution against the master)"
            endpoint={`/api/scenes/${scene.id}/review`}
            ownerChecks={requiredSceneChecks(scene)}
            current={scene.qc.checks}
            notes={scene.approval.notes}
            experimental={scene.experimental}
            promoteEndpoint={`/api/scenes/${scene.id}/promote`}
          />
          {promotion ? <GateStatus checks={promotion} label="Promotion requirements met" /> : null}
          <RequestForm
            endpoint={`/api/scenes/${scene.id}/regenerate`}
            label="Request regeneration of this scene"
            hint="Rejects this version and reserves the next version slot. No GPU job is started; other scenes are not affected."
          />
        </div>
      </div>
    </div>
  );
}
