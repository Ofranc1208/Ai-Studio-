"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FinishButton } from "@/components/finish-button";
import { ReplaceImage } from "@/components/replace-image";
import { ReviewPanel, type CheckState } from "@/components/review/review-panel";
import { ShotLockStrip, type LockOptions, type ShotLockView } from "@/components/shot-locks";
import { useReviewer } from "@/components/review/use-post";
import { Chip, TECHNIQUE_LABEL } from "@/components/ui";
import type { ShotStatus } from "@/lib/projects/progress";

export type CardVersion = { takeId: string; label: string; src: string; inUse: boolean; source: string | null };
export type CardApprove = { kind: "none" } | { kind: "file" } | { kind: "scene"; sceneId: string; ownerChecks: string[]; current: CheckState; notes: string; experimental: boolean; needsEvidence: boolean };
/** The shot's place in the story: its scene, how it follows the shot before, and what changes during it. */
export type CardStory = { sceneId: string | null; sceneTitle: string; link: string; linkLabel: string; master: boolean; change: string; waitsForMaster: string | null };
export type CardShot = ShotStatus & { line: string; onScreenText: string; prompt: string; recipe: string | null; versionList: CardVersion[]; approve: CardApprove; lock: ShotLockView; story: CardStory; pictureCut?: boolean };

/** One shot on the storyboard: image, versions, prompt, Regenerate, Approve, Replace image. Everything for the common case, in place. */
export function ShotCard({ projectId, shot, queued, busyElsewhere, lockOptions }: { projectId: string; shot: CardShot; queued?: { status: string } | null; busyElsewhere: boolean; lockOptions: LockOptions }) {
  const router = useRouter();
  const [by] = useReviewer();
  const api = `/api/projects/${projectId}/shots/${shot.id}`;
  const inUseIdx = Math.max(0, shot.versionList.findIndex((v) => v.inUse));
  const sig = shot.versionList.map((x) => `${x.takeId}${x.inUse ? "*" : ""}`).join();
  const [pick, setPick] = useState<{ sig: string; idx: number } | null>(null);
  const idx = pick && pick.sig === sig ? Math.min(pick.idx, shot.versionList.length - 1) : inUseIdx;
  const setIdx = (i: number) => setPick({ sig, idx: i });
  const [draft, setDraft] = useState<{ base: string; text: string } | null>(null);
  const prompt = draft && draft.base === shot.prompt ? draft.text : shot.prompt;
  const setPrompt = (text: string) => setDraft({ base: shot.prompt, text });
  const [gen, setGen] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const count = shot.versionList.length;

  const v = shot.versionList[idx];
  const shown = v?.src ?? shot.thumb;
  const viewingOther = Boolean(v && !v.inUse);
  const working = gen || queued?.status === "running";

  async function post(path: string, body: unknown, method = "POST") {
    const r = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    return { ok: r.ok, error: j.error ?? `Request failed (${r.status}).` };
  }
  async function regenerate() {
    setGen(true);
    setMsg(null);
    if (prompt !== shot.prompt) {
      const s = await post(api, { imagePrompt: prompt }, "PATCH");
      if (!s.ok) { setGen(false); setMsg({ ok: false, text: s.error }); return; }
    }
    const r = await post(`${api}/generate`, { step: "keyframe" });
    setGen(false);
    setMsg(r.ok ? { ok: true, text: "New version added." } : { ok: false, text: r.error });
    router.refresh();
  }
  async function useVersion() {
    setBusy(true);
    const r = await post(`${api}/use`, { takeId: v!.takeId, by: by || "owner" });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: "Using this version." } : { ok: false, text: r.error });
    router.refresh();
  }
  async function approve() {
    setBusy(true);
    const r = await post(`${api}/review`, { decision: "approve", by, target: "image" });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: "Approved." } : { ok: false, text: r.error });
    router.refresh();
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-900">
      <div className="relative aspect-[9/16] bg-ink-800">
        <Link href={`/projects/${projectId}/shots/${shot.id}`} title="Open the full shot page">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shown ? <img src={shown} alt={shot.id} loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center px-4 text-center text-xs text-zinc-500">No image yet.<br />Press Regenerate, or Replace image to use your own.</div>}
        </Link>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/70 to-transparent p-2">
          <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-zinc-100">{String(shot.order).padStart(2, "0")}</span>
          <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-zinc-300">{TECHNIQUE_LABEL[shot.technique]} · {shot.durationS}s</span>
        </div>
        {count > 1 ? (
          <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-2">
            <button type="button" aria-label="Previous version" disabled={idx === 0} onClick={() => setIdx(idx - 1)} className="grid h-8 w-8 place-items-center rounded-full bg-black/70 text-lg text-white disabled:opacity-30">‹</button>
            <span className="rounded-full bg-black/70 px-2.5 py-1 text-[11px] text-zinc-100">version {idx + 1} of {count}{v?.source ? ` · ${v.source === "upload" ? "uploaded" : "library"}` : ""}</span>
            <button type="button" aria-label="Next version" disabled={idx === count - 1} onClick={() => setIdx(idx + 1)} className="grid h-8 w-8 place-items-center rounded-full bg-black/70 text-lg text-white disabled:opacity-30">›</button>
          </div>
        ) : null}
        {working || queued ? (
          <div className="absolute inset-0 grid place-items-center bg-ink-950/75 backdrop-blur-[1px]">
            <div className="text-center text-xs text-sky-200">
              {working ? <span className="mx-auto mb-2 block h-7 w-7 animate-spin rounded-full border-2 border-sky-300 border-t-transparent" /> : null}
              {working ? "Generating… about a minute" : `Waiting (${queued!.status})`}
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {shot.image === "approved" ? <Chip tone="ok">✓ Approved</Chip> : shot.image === "draft" ? <Chip tone="warn">To approve</Chip> : <Chip>No image</Chip>}
          {shot.stale ? <Chip tone="bad" title="The prompt or image changed after a clip or version was made">out of date</Chip> : null}
          {shot.edited ? <Chip tone="info">edited</Chip> : null}
          {shot.story.master ? <Chip tone="info" title="Its approved image establishes the set, light and wardrobe for the scene's other shots">scene master</Chip> : null}
          {shot.story.sceneId && !shot.story.master ? <span className="text-[10px] text-zinc-500" title={shot.story.linkLabel}>{shot.story.linkLabel}</span> : null}
        </div>
        {shot.story.change ? <p className="line-clamp-2 text-[11px] leading-4 text-zinc-500" title={shot.story.change}>{shot.story.change}</p> : null}
        {shot.story.waitsForMaster ? <p className="text-[11px] leading-4 text-sky-300/80">Waits for the scene master ({shot.story.waitsForMaster}) to be approved.</p> : null}
        {shot.line ? <p className="line-clamp-3 text-xs leading-5 text-zinc-400">“{shot.line}”</p> : <p className="line-clamp-2 text-xs text-zinc-500">{shot.beat}</p>}

        {shot.recipe ? (
          <label className="block text-[11px] text-zinc-500">
            Image prompt
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} className="field mt-1 text-xs leading-5" placeholder="Describe the picture for this shot…" />
          </label>
        ) : <p className="text-[11px] text-zinc-500">A designed image (no prompt). Use Replace image to swap it.</p>}

        {shot.pictureCut ? <p className="text-xs text-zinc-400">This cut belongs to an accepted picture. Generate and approve it in Creative Studio.</p> : viewingOther ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200">
            <span>Viewing an older version.</span>
            <button type="button" disabled={busy} onClick={useVersion} className="btn-secondary px-2 py-1 text-xs">Use this one</button>
          </div>
        ) : null}

        {shot.pictureCut ? null : <div className="mt-auto flex flex-wrap items-center gap-2">
          {shot.recipe ? <button type="button" disabled={working || busyElsewhere || Boolean(queued) || shot.lock.issues.length > 0} title={shot.lock.issues.length ? shot.lock.issues.join(" ") : undefined} onClick={regenerate} className="btn-primary px-3 py-1.5 text-xs">↻ Regenerate</button> : null}
          {shot.image !== "approved" && shot.approve.kind === "file" ? <button type="button" disabled={busy || !by.trim() || shot.image === "missing" || viewingOther} title={by.trim() ? "Approve the image in use" : "Type your name at the top first"} onClick={approve} className="btn-ok px-3 py-1.5 text-xs">Approve</button> : null}
          {shot.image !== "approved" && shot.approve.kind === "scene" ? <button type="button" disabled={shot.image === "missing"} onClick={() => setReview((x) => !x)} className="btn-ok px-3 py-1.5 text-xs">{review ? "Close" : "Approve…"}</button> : null}
          <ReplaceImage endpoint={`${api}/image`} compact />
        </div>}
        {shot.pictureCut ? null : shot.approve.kind === "scene" && shot.image !== "missing" ? <FinishButton sceneId={shot.approve.sceneId} disabled={working || busyElsewhere || viewingOther} title={viewingOther ? "Finish works on the version in use" : undefined} /> : null}
        {shot.pictureCut ? null : review && shot.approve.kind === "scene" ? (
          <div className="rounded-xl border border-ink-700 bg-ink-950 p-3">
            {shot.approve.needsEvidence ? <p className="mb-2 text-xs text-amber-300">This image needs a master-vs-still comparison first: open the shot page.</p> : null}
            <ReviewPanel title="Check the image, then decide" endpoint={`/api/scenes/${shot.approve.sceneId}/review`} ownerChecks={shot.approve.ownerChecks} current={shot.approve.current} notes={shot.approve.notes} experimental={shot.approve.experimental} />
          </div>
        ) : null}
        {msg ? <p className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p> : null}
        <Link href={`/projects/${projectId}/shots/${shot.id}`} className="text-[11px] text-zinc-500 hover:text-brass-300">More options for this shot →</Link>
        {shot.technique !== "graphic" ? <ShotLockStrip key={JSON.stringify(shot.lock)} api={api} lock={shot.lock} options={lockOptions} /> : null}
      </div>
    </article>
  );
}
