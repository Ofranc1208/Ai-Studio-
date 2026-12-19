"use client";

import { useEffect, useState } from "react";
import type { BriefView } from "@/components/research-brief";
import { briefStatusLabel, shownBrief } from "@/components/start-project-files/brief-status";
import { Chip, fmtET } from "@/components/ui";
import { FIRST_PLATFORM, IMPLEMENTED, PLATFORMS, type PlatformSlug } from "./platforms/platform-list";

/**
 * Review stage: the Master Content Brief approval and each platform's honest status.
 * Reads existing state only. No platform assets or approvals exist yet, so none are shown.
 */
function ShortsStatus({ projectId }: { projectId?: string | null }) {
  const [summary, setSummary] = useState("Not started");
  useEffect(() => {
    if (!projectId) return;
    let gone = false;
    void fetch(`/api/projects/${projectId}/youtube-shorts`).then(async (response) => {
      if (!response.ok) return;
      const body = await response.json() as { summary?: string };
      if (!gone && body.summary) setSummary(body.summary);
    }).catch(() => undefined);
    return () => { gone = true; };
  }, [projectId]);
  const tone = summary === "Approved" ? "ok" : summary === "Blocked" || summary === "Stale" ? "warn" : summary === "Pending review" ? "brass" : "muted";
  return <Chip tone={tone}>{summary}</Chip>;
}

export function ReviewStage({
  title,
  brief,
  draft,
  projectId = null,
  onOpenPlatform,
}: {
  title: string;
  brief: BriefView | null;
  draft: BriefView | null;
  projectId?: string | null;
  onOpenPlatform: (slug: PlatformSlug) => void;
}) {
  const shown = shownBrief(brief, draft);
  const approved = brief?.status === "approved";
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-xl font-medium tracking-tight text-zinc-100">Review</h2>
        <p className="text-sm text-zinc-400">Inspect each platform&apos;s content and approval on its own. Productions handles media generation.</p>
      </header>

      <section aria-labelledby="review-brief" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-700/80 px-4 py-3">
        <div className="min-w-0">
          <h3 id="review-brief" className="text-sm font-semibold text-zinc-50">Master Content Brief</h3>
          <p className="truncate text-xs text-zinc-500">{title}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Chip tone={approved ? "ok" : shown?.status === "pending_review" ? "brass" : "muted"}>{briefStatusLabel(shown, false)}</Chip>
          {approved && brief?.approval ? <span className="text-zinc-500">by {brief.approval.by} · {fmtET(brief.approval.at)}</span> : null}
          {approved && draft?.status === "pending_review" ? <span className="text-zinc-500">A newer draft is pending review.</span> : null}
        </div>
      </section>

      <section aria-labelledby="review-platforms" className="space-y-2">
        <h3 id="review-platforms" className="eyebrow">Platform content</h3>
        <ul className="divide-y divide-ink-700/80 rounded-xl border border-ink-700/80">
          {PLATFORMS.map((p) => (
            <li key={p.slug} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="text-sm font-medium text-zinc-100">{p.label}</span>
                {p.slug === FIRST_PLATFORM ? <Chip tone="brass">First to be developed</Chip> : null}
              </span>
              <span className="flex flex-wrap items-center gap-2 text-xs">
                {p.slug === "youtube-shorts" ? <ShortsStatus projectId={projectId} /> : <span className="text-zinc-500">{IMPLEMENTED.has(p.slug) ? "No asset generated yet" : "Not yet implemented"}</span>}
                {p.slug === "youtube-shorts" ? null : <Chip tone="muted">No approval</Chip>}
                {approved ? (
                  <button type="button" onClick={() => onOpenPlatform(p.slug)} className="btn-ghost h-7 px-2 text-xs">
                    Open workspace
                  </button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="review-productions" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-700/80 px-4 py-3">
        <div>
          <h3 id="review-productions" className="text-sm font-semibold text-zinc-50">Productions</h3>
          <p className="text-xs text-zinc-500">Continue stays in Creative Studio. Productions remains available for advanced manual control.</p>
        </div>
        <span className="text-xs text-zinc-500">
          {approved ? <>Use <span className="text-zinc-300">Continue</span> for the next department, or <span className="text-zinc-300">Advanced: Productions</span> for the seven-stage pages.</> : "Available after the Master Content Brief is approved."}
        </span>
      </section>
    </div>
  );
}
