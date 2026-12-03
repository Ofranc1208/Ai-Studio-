import Link from "next/link";
import { ClipQueue, type MotionRow } from "@/components/clip-queue";
import { ActionButton, ReviewerField } from "@/components/project-actions";
import { Chip, Empty, Panel, Stat, StepIntro } from "@/components/ui";
import { orderedShots, selectedTake } from "@/lib/projects/shots";
import type { Shot } from "@/lib/projects/schema";
import { readUgcClip } from "@/lib/ugc/store";
import { readVoice } from "@/lib/voices/store";
import type { VoiceProfile } from "@/lib/voices/schema";
import { loadProgress, loadProject } from "../data";

export const dynamic = "force-dynamic";

async function takeVideo(projectId: string, s: Shot): Promise<{ src: string | null; label: string | null }> {
  const t = selectedTake(s);
  if (!t) return { src: null, label: null };
  if (t.kind === "ugc" && t.id) {
    const c = await readUgcClip(t.id).catch(() => null);
    return { src: c ? `/api/ugc/${c.id}/media/${c.videoFile}` : null, label: `${t.takeId}${t.experimental ? " · experimental" : ""}` };
  }
  if (t.kind === "file" && t.file) return { src: `/api/projects/${projectId}/media/${t.file}`, label: `${t.takeId}${t.experimental ? " · experimental" : ""}` };
  return { src: null, label: t.takeId };
}

const approvalTone = (s?: string) => (s === "approved" ? "ok" : s === "rejected" ? "bad" : "warn");

/** Step 4 · Production: dialogue takes, then talking clips and B-roll motion for approved shots, in one GPU queue. */
export default async function ProductionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const g = await loadProgress(id);
  const lines = new Map(p.script.lines.map((l) => [l.id, l.narration]));
  const shots = orderedShots(p);
  const st = new Map(g.shots.map((s) => [s.id, s]));
  const motion = shots.filter((s) => s.technique === "talking" || s.technique === "broll-i2v");
  const rows: MotionRow[] = await Promise.all(motion.map(async (s) => {
    const v = await takeVideo(p.id, s);
    return { ...st.get(s.id)!, line: s.lineIds.map((l) => lines.get(l) ?? "").join(" "), video: v.src, takeLabel: v.label };
  }));
  const talking = shots.filter((s) => s.technique === "talking");
  const voiceIds = [...new Set(talking.flatMap((s) => (s.audio?.kind === "voiceTake" && s.audio.id ? [s.audio.id] : [])))];
  const voices = new Map<string, VoiceProfile | null>(await Promise.all(voiceIds.map(async (v) => [v, await readVoice(v).catch(() => null)] as const)));
  const ready = rows.filter((r) => r.ready).length;
  const exp = rows.filter((r) => r.clip === "experimental").length;
  const voiceOk = talking.filter((s) => st.get(s.id)?.audio === "approved").length;
  const stills = shots.filter((s) => s.technique === "still-motion" || s.technique === "graphic").length;

  return (
    <div className="space-y-6">
      <StepIntro step="Step 6 of 7 · Production" title="Turn the pictures into moving clips">
        First listen to each line of dialogue and approve the ones that sound right. Then press the clip button to animate every approved picture, one after another on your GPU. A clip shows up here when it is done; watch it, and approve it if you like it. Pictures that are not approved yet are skipped.
      </StepIntro>
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Voice takes approved" value={`${voiceOk}/${talking.length}`} tone={voiceOk === talking.length ? "ok" : "warn"} />
        <Stat label="Clips ready" value={`${ready}/${rows.length}`} tone={ready === rows.length ? "ok" : "warn"} hint="approved and current" />
        <Stat label="Experimental clips" value={exp} tone={exp ? "warn" : undefined} hint="preview renders only" />
        <Stat label="Stills & graphics" value={stills} hint="no clip needed: camera moves in the edit" />
      </div>

      <Panel title="1 · Voice takes" subtitle="Listen at normal speed, then approve. Talking clips are made from the approved take, so lip sync follows this audio." actions={<ReviewerField />}>
        {talking.length ? (
          <div className="space-y-3">
            {[...voices.entries()].map(([vid, v]) => (
              <p key={vid} className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                Voice profile <Link className="text-brass-400" href={`/voices/${vid}`}>{v?.displayName ?? vid}</Link>
                <Chip tone={approvalTone(v?.approval.status)}>{v?.approval.status.replace(/_/g, " ") ?? "missing"}</Chip>
                {v && v.approval.status !== "approved" ? <span className="text-amber-300">The profile needs approval too (on the voice page).</span> : null}
              </p>
            ))}
            <div className="grid gap-2 lg:grid-cols-2">
              {talking.map((s) => {
                const a = s.audio?.kind === "voiceTake" ? s.audio : null;
                const v = a?.id ? voices.get(a.id) : null;
                const sample = v && a?.file ? v.samples.find((x) => x.file === a.file) : undefined;
                const status = sample?.approval?.status ?? "pending_review";
                return (
                  <div key={s.id} className="rounded-xl border border-ink-700 bg-ink-950/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/projects/${p.id}/shots/${s.id}`} className="truncate text-sm text-zinc-100">{String(s.order).padStart(2, "0")} · {s.id}</Link>
                      {a ? <Chip tone={approvalTone(status)}>{status.replace(/_/g, " ")}</Chip> : <Chip tone="bad">no audio</Chip>}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-400">“{s.lineIds.map((l) => lines.get(l) ?? "").join(" ")}”</p>
                    {a?.id && a.file ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <audio controls preload="none" src={`/api/voices/${a.id}/media/${encodeURIComponent(a.file)}`} className="h-8 min-w-0 flex-1" />
                        {status !== "approved" ? <ActionButton endpoint={`/api/voices/${a.id}/takes/${encodeURIComponent(a.file)}/review`} body={{ decision: "approve" }} label="Approve take" needsReviewer /> : null}
                        {status !== "rejected" ? <ActionButton endpoint={`/api/voices/${a.id}/takes/${encodeURIComponent(a.file)}/review`} body={{ decision: "reject" }} label="Reject" needsReviewer /> : null}
                      </div>
                    ) : <p className="mt-2 text-xs text-zinc-500">Attach a voice take from the <Link className="text-brass-400" href={`/projects/${p.id}/advanced#generate`}>advanced view</Link> or record one on the <Link className="text-brass-400" href="/voices">voice page</Link>.</p>}
                    {sample?.durationS ? <p className="mt-1 text-[11px] text-zinc-600">{a?.file} · {sample.durationS.toFixed(2)}s</p> : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : <Empty>No talking shots in this project.</Empty>}
      </Panel>

      <section className="space-y-3">
        <div>
          <h3 className="text-base font-semibold text-zinc-50">2 · Clips</h3>
          <p className="text-xs text-zinc-500">Only shots with an approved image (and, for talking shots, an approved voice take) are queued, unless you switch on experimental test clips.</p>
        </div>
        {rows.length ? <ClipQueue projectId={p.id} rows={rows} /> : <Empty>No talking or B-roll motion shots: every shot is a still or graphic.</Empty>}
      </section>
    </div>
  );
}
