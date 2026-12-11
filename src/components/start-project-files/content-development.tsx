"use client";

import Link from "next/link";
import { ResearchBrief, type BriefView } from "../research-brief";
import { briefStatusLabel, shownBrief } from "./brief-status";

/** What the existing brief contains, by section. A map of the schema, not progress. */
const BRIEF_OUTLINE = [
  { title: "Core discovery", detail: "The central message and the discoveries that carry the story." },
  { title: "Audience takeaway", detail: "Who it is for, why they care, and the before-and-after shift." },
  { title: "Questions and misconceptions", detail: "What the audience is likely to ask or get wrong." },
  { title: "Creative opportunities", detail: "Visual ideas, comparisons, and reasons to keep watching." },
  { title: "Factual verification", detail: "Claims for your review, with limits. Nothing is approved for you." },
  { title: "Research sources", detail: "Public pages, only when you choose to read them." },
] as const;

/**
 * Right column of the Master Content Brief workspace.
 * Uses the existing research actions and the existing brief view; it adds no generation of its own.
 */
export function ContentDevelopment({
  projectId,
  brief,
  draft,
  researchBusy,
  onResearch,
  onBriefChange,
  error,
}: {
  projectId: string;
  brief: BriefView | null;
  draft: BriefView | null;
  researchBusy: "knowledge" | "pages" | null;
  onResearch: (external: boolean) => void;
  onBriefChange: (next: { current: BriefView | null; draft: BriefView | null }) => void;
  error: string | null;
}) {
  const shown = shownBrief(brief, draft);
  const approved = brief?.status === "approved";
  const statusTone = shown?.status === "approved" ? "text-emerald-300" : shown?.status === "pending_review" ? "text-brass-300" : "text-zinc-500";

  return (
    <section aria-labelledby="content-development" className="panel space-y-5 p-5 sm:p-6">
      <header className="space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="content-development" className="text-lg font-semibold tracking-tight text-zinc-50">Content development</h2>
          <span className={`text-xs font-medium ${researchBusy ? "text-sky-300" : statusTone}`} aria-live="polite">{briefStatusLabel(shown, researchBusy)}</span>
        </div>
        <p className="text-sm text-zinc-400">Prepare the foundation for screenplay and production.</p>
      </header>

      {shown ? (
        <ResearchBrief projectId={projectId} brief={brief} draft={draft} onChange={onBriefChange} />
      ) : (
        <ol className="divide-y divide-ink-700/80 rounded-xl border border-ink-700/80">
          {BRIEF_OUTLINE.map((s, i) => (
            <li key={s.title} className="flex gap-3 px-4 py-3">
              <span className="font-mono text-xs font-semibold text-brass-400/80">{String(i + 1).padStart(2, "0")}</span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-zinc-100">{s.title}</span>
                <span className="block text-xs text-zinc-500">{s.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="space-y-2 border-t border-ink-700/80 pt-4">
        <button
          type="button"
          onClick={() => onResearch(false)}
          disabled={researchBusy !== null}
          className={`${shown ? "btn-secondary" : "btn-primary"} h-11 w-full text-sm`}
        >
          {researchBusy === "knowledge" ? "Writing the brief…" : shown ? "Write a new draft" : "Generate Master Content Brief"}
        </button>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onResearch(true)}
            disabled={researchBusy !== null}
            className="rounded text-sm text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass-500/50 disabled:opacity-50"
          >
            {researchBusy === "pages" ? "Reading pages…" : "Also read public pages"}
          </button>
          {shown ? <span className="text-xs text-zinc-500">A new draft does not replace an approved brief until you approve it.</span> : null}
        </div>
        {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
      </div>

      {approved ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3">
          <p className="text-sm text-emerald-300">Brief approved. Continue to Content for platform work, or to Productions for screenplay and media.</p>
          <Link href={`/projects/${projectId}`} className="btn-primary h-9 px-4 text-sm hover:text-ink-950">Continue to production →</Link>
        </div>
      ) : null}
    </section>
  );
}
