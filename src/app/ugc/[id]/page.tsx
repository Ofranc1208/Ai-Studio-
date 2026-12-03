import { notFound } from "next/navigation";
import Link from "next/link";
import { readUgcClip } from "@/lib/ugc/store";
import { clipApprovalCheck, currentClipPins } from "@/lib/ugc/gate";
import { clipPromotionChecks } from "@/lib/ugc/promote";
import { ClipPanel } from "@/components/lab/clip-panel";
import { MadeWith } from "@/components/made-with";
import { GateStatus } from "@/components/review/gate-status";

export const dynamic = "force-dynamic";

export default async function UgcDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let clip;
  try {
    clip = await readUgcClip(id);
  } catch {
    notFound();
  }
  const gate = clipApprovalCheck(clip, await currentClipPins(clip).catch(() => ({})));
  const promotion = clip.experimental ? await clipPromotionChecks(clip).then((r) => r.checks).catch((e: Error) => [{ label: "promotion checks", ok: false, reason: e.message }]) : null;
  return (
    <div className="space-y-8 max-w-3xl">
      <header>
        <p className="text-xs uppercase tracking-wide text-zinc-500">
          <Link href="/ugc" className="text-brass-400">UGC Studio</Link>
        </p>
        <h2 className="text-2xl font-semibold text-zinc-50">{clip.displayName}</h2>
        <p className="text-sm text-zinc-400">
          {clip.id} · {clip.quality.technical.status} · {clip.quality.production.status} · {clip.width}×{clip.height} · {clip.durationS.toFixed(2)}s · {clip.fps.toFixed(2)} fps
        </p>
        <p className="text-sm text-zinc-400">
          Actor: <Link className="text-brass-400" href={`/actors/${clip.actorId}`}>{clip.actorId}</Link>
          {" · "}
          Voice: <Link className="text-brass-400" href={`/voices/${clip.voiceId}`}>{clip.voiceId}</Link>
          {" · "}
          take {clip.takeFile}
        </p>
        {clip.experimental ? (
          <p className="text-xs text-red-400 mt-2">
            Experimental clip: made from unapproved inputs. It can be reviewed for learning; it can only reach production through promotion (verified provenance, cleared licences, inputs now approved with the same hashes, technical pass, owner approval).
          </p>
        ) : null}
        {clip.sourcePending.portrait || clip.sourcePending.voice ? (
          <p className="text-xs text-amber-400 mt-2">
            Source assets are still pending review
            {clip.sourcePending.portrait ? " (portrait)" : ""}
            {clip.sourcePending.voice ? " (voice)" : ""}. This clip is also pending and is not auto-approved.
          </p>
        ) : null}
      </header>
      <GateStatus checks={[gate]} label="Approved for use in a production" />
      {promotion ? <GateStatus checks={promotion} label="Promotion requirements met" /> : null}
      <ClipPanel clip={clip} />
      <section className="rounded-xl border border-ink-700 bg-ink-900 p-5 space-y-2 text-sm">
        <p><span className="text-zinc-500">Engine / recipe:</span> {clip.engineId} / {clip.recipeId}</p>
        <p><Link className="text-brass-400" href={`/lab?a=${clip.id}`}>Open in Production Lab (report, A/B, review)</Link></p>
        <p><span className="text-zinc-500">Seed:</span> {clip.seed}</p>
        <p><span className="text-zinc-500">Prompt ID:</span> {clip.promptId ?? "—"}</p>
        <p><span className="text-zinc-500">Elapsed:</span> {clip.elapsedMs != null ? `${(clip.elapsedMs / 1000).toFixed(1)}s` : "—"}</p>
        <p className="whitespace-pre-wrap"><span className="text-zinc-500">Prompt:</span> {clip.prompt}</p>
        <MadeWith lookup={{ promptId: clip.promptId, root: "ugc", graphRel: `${clip.id}/workflow.api.json`, label: `Talking clip: ${clip.displayName}` }} />
      </section>
    </div>
  );
}
