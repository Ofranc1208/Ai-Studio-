"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BRIEF_APPROVAL_DISTINCTION, type ClaimDecision } from "@/lib/projects/research-files/document";
import { ResearchBrief, type BriefView } from "../research-brief";
import { approvalOpen, briefStatusLabel, shownBrief } from "./brief-status";

/** What the brief will contain. A map of the saved document, not a progress tracker. */
const BRIEF_OUTLINE = [
  { title: "Core discovery", detail: "The central message and meaningful discoveries." },
  { title: "Audience takeaway", detail: "Why the story matters and what the audience learns." },
  { title: "Questions and misconceptions", detail: "Investigate and resolve important questions." },
  { title: "Creative opportunities", detail: "Narrative potential and interesting connections." },
  { title: "Factual evidence", detail: "Claims, sources, and limitations, opened when you want them." },
] as const;

/**
 * Right column of the Master Content Brief workspace.
 * Uses the existing research actions and the existing brief view; it adds no generation of its own.
 */
export function ContentDevelopment({
  projectId,
  brief,
  draft,
  claimDecisions,
  researchBusy,
  briefPending,
  loadFailed,
  onResearch,
  onReload,
  onBriefChange,
  error,
}: {
  projectId: string;
  brief: BriefView | null;
  draft: BriefView | null;
  claimDecisions: ClaimDecision[];
  researchBusy: boolean;
  briefPending: boolean;
  loadFailed: boolean;
  onResearch: (revisionNote?: string) => boolean;
  onReload: () => void;
  onBriefChange: (next: { current: BriefView | null; draft: BriefView | null; claims?: ClaimDecision[] }) => void;
  error: string | null;
}) {
  const shown = shownBrief(brief, draft);
  const approved = brief?.status === "approved";
  const [note, setNote] = useState("");
  const [holding, setHolding] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);
  const researching = researchBusy || holding;
  const canApprove = approvalOpen(shown?.status, researching);
  const statusTone = shown?.status === "approved" ? "text-emerald-300" : shown?.status === "pending_review" ? "text-brass-300" : "text-zinc-500";
  const status = briefPending && !shown ? "Loading…" : briefStatusLabel(shown, researching);
  const failure = approveError || error;

  useEffect(() => {
    if (researchBusy) setHolding(true);
    else setHolding(false);
  }, [researchBusy]);

  function regenerate() {
    if (researching || approving || briefPending) return;
    setHolding(true);
    if (!onResearch(note.trim() || undefined)) setHolding(false);
  }

  async function approve() {
    if (researching) return;
    setApproving(true);
    setApproveError(null);
    try {
      const r = await fetch(`/api/projects/${projectId}/brief`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: "approve", by: "Owner" }),
      });
      const j = (await r.json()) as { error?: string };
      if (!r.ok) { setApproveError(j.error ?? "Could not approve the brief."); return; }
      const again = await fetch(`/api/projects/${projectId}/research`);
      const saved = (await again.json()) as { current: BriefView | null; draft: BriefView | null; claims?: ClaimDecision[]; error?: string };
      if (!again.ok) { setApproveError(saved.error ?? "Could not reload the brief."); return; }
      onBriefChange(saved);
    } catch {
      setApproveError("Could not approve the brief.");
    } finally {
      setApproving(false);
    }
  }

  return (
    <section aria-labelledby="content-development" className="panel space-y-5 p-5 sm:p-6">
      <header className="space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="content-development" className="text-lg font-semibold tracking-tight text-zinc-50">Content development</h2>
          <span className={`text-xs font-medium ${researchBusy || (briefPending && !shown) ? "text-sky-300" : statusTone}`} aria-live="polite">{status}</span>
        </div>
        <p className="text-sm text-zinc-400">One researched foundation for every platform.</p>
      </header>

      {failure ? <p role="alert" className="text-sm text-red-400">{failure}</p> : null}

      {shown ? (
        <ResearchBrief projectId={projectId} brief={brief} draft={draft} claimDecisions={claimDecisions} locked={researching} onChange={onBriefChange} />
      ) : briefPending ? (
        <p className="text-sm text-zinc-400">Loading the saved brief…</p>
      ) : loadFailed ? (
        <p className="text-sm text-amber-200/90">The saved brief could not be loaded. Nothing was regenerated.</p>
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
        {loadFailed && !shown ? (
          <button type="button" onClick={onReload} className="btn-secondary h-11 w-full text-sm">Reload saved brief</button>
        ) : (
          <>
            {shown && !researching ? (
              <label className="block text-xs text-zinc-500">
                Optional note for the next brief
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="field mt-1 w-full text-sm" />
              </label>
            ) : null}
            {canApprove ? <p className="text-xs leading-relaxed text-zinc-500">{BRIEF_APPROVAL_DISTINCTION}</p> : null}
            <div className={canApprove ? "grid gap-2 sm:grid-cols-2" : ""}>
              <button
                type="button"
                onClick={regenerate}
                disabled={researching || briefPending || approving}
                className={`${shown ? "btn-secondary" : "btn-primary"} h-11 w-full text-sm`}
              >
                {researching ? "Researching…" : shown ? "Regenerate brief" : "Generate Master Content Brief"}
              </button>
              {canApprove ? (
                <button type="button" onClick={() => void approve()} disabled={approving || briefPending} className="btn-primary h-11 w-full text-sm">
                  {approving ? "Approving…" : "Approve brief"}
                </button>
              ) : null}
            </div>
          </>
        )}
        <p className="text-xs leading-relaxed text-zinc-500">
          {researching
            ? "Research is in progress. Approval stays closed until it finishes. The saved brief stays until the new one is ready."
            : shown
              ? "Approve the creative foundation or regenerate it with public research. If research fails, the saved brief stays."
              : "Automatically researches, analyzes and develops your approved story."}
        </p>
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
