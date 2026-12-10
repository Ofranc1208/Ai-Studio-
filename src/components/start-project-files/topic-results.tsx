"use client";

import { useState } from "react";
import type { ExploreResult } from "@/lib/projects/start/discover";
import type { EvalResult } from "@/lib/projects/start/evaluate";
import { ResearchBrief, type BriefView } from "../research-brief";

/** Headlines, recommendation, confirm, and the brief actions. Criteria disclosure stays here. */
export function TopicResults({
  explore,
  evaluation,
  evalFresh,
  pick,
  evalBusy,
  busy,
  saving,
  projectId,
  brief,
  draft,
  researchBusy,
  onChoose,
  onEvaluate,
  onConfirm,
  onResearch,
  onBriefChange,
}: {
  explore: ExploreResult;
  evaluation: EvalResult | null;
  evalFresh: boolean;
  pick: number | null;
  evalBusy: boolean;
  busy: boolean;
  saving: boolean;
  projectId: string | null;
  brief: BriefView | null;
  draft: BriefView | null;
  researchBusy: "knowledge" | "pages" | null;
  onChoose: (index: number) => void;
  onEvaluate: () => void;
  onConfirm: () => void;
  onResearch: (external: boolean) => void;
  onBriefChange: (next: { current: BriefView | null; draft: BriefView | null }) => void;
}) {
  const [openCriteria, setOpenCriteria] = useState(false);
  return (
    <section className="space-y-3" aria-live="polite">
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
        Suggested story titles{explore.source === "model" ? "" : explore.source === "off" ? " · model off" : " · not from the model"}
      </p>
      {explore.note ? <p className="text-sm text-amber-200/90">{explore.note}</p> : null}
      {explore.topics.length === 3 ? (
        <>
          <ol className="space-y-2">
            {explore.topics.map((topic, i) => {
              const id = String(i + 1).padStart(2, "0") as "01" | "02" | "03";
              const scored = evalFresh ? evaluation?.topics.find((t) => t.id === id) : undefined;
              const recommended = evalFresh && evaluation?.recommendedId === id;
              return (
                <li key={`${i}-${topic.slice(0, 40)}`}>
                  <button
                    type="button"
                    onClick={() => onChoose(i)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left text-sm leading-relaxed text-zinc-100 ${pick === i ? "border-brass-500 bg-brass-500/10" : recommended ? "border-brass-500/70" : "border-ink-700 hover:border-brass-500/60"}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold tracking-wide text-brass-400">{id}</span>
                      {scored?.evaluated && scored.overall != null ? <span className="text-xs text-zinc-400">{scored.overall.toFixed(1)}{scored.eligible ? "" : " · not eligible"}{recommended ? " · recommended" : ""}</span> : null}
                    </span>
                    <span className="mt-1 block">{topic}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <button type="button" onClick={onEvaluate} disabled={evalBusy} className="btn-secondary h-9 px-3 text-sm">
            {evalBusy ? "Evaluating…" : "Recommend best title"}
          </button>
        </>
      ) : null}
      {evalFresh && evaluation ? (
        <div className="space-y-2 text-sm text-zinc-300">
          {evaluation.source === "model" ? (
            <>
              <p>{evaluation.recommendedId ? `Recommended ${evaluation.recommendedId}.` : "No title recommended."} {evaluation.explanation}</p>
              <button type="button" onClick={() => setOpenCriteria((o) => !o)} className="text-xs text-brass-300">{openCriteria ? "Hide criteria" : "Show criteria"}</button>
              {openCriteria ? (
                <ul className="space-y-2 text-xs text-zinc-400">
                  {evaluation.topics.map((t) => (
                    <li key={t.id}>
                      <span className="text-zinc-200">{t.id}</span>
                      {t.evaluated && t.scores ? ` curiosity ${t.scores.curiosity} · audience ${t.scores.audience} · engagement ${t.scores.engagement} · novelty ${t.scores.novelty} · value ${t.scores.value} · brand ${t.scores.brand}` : " not evaluated"}
                      {t.assessment ? <span className="mt-0.5 block text-zinc-300">{t.assessment}</span> : null}
                      {t.credibilityNote ? <span className="mt-0.5 block">{t.credibilityNote}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <p>{evaluation.note ?? evaluation.explanation}</p>
          )}
        </div>
      ) : null}
      {pick !== null && explore.topics[pick] ? (
        <div className="space-y-2">
          <p className="text-sm text-emerald-300">Selected {String(pick + 1).padStart(2, "0")}. Confirming keeps this story and saves the title. It does not start a film.</p>
          <button type="button" onClick={onConfirm} disabled={busy || saving} className="btn-primary h-9 px-3 text-sm">{projectId ? "Story saved" : saving ? "Saving…" : "Confirm story and title"}</button>
          {projectId ? (
            <>
              <button type="button" onClick={() => onResearch(false)} disabled={researchBusy !== null} className="btn-secondary ml-2 h-9 px-3 text-sm">{researchBusy === "knowledge" ? "Writing the brief…" : "Develop brief"}</button>
              <button type="button" onClick={() => onResearch(true)} disabled={researchBusy !== null} className="ml-2 text-sm text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline">{researchBusy === "pages" ? "Reading pages…" : "Also read public pages"}</button>
            </>
          ) : null}
        </div>
      ) : null}
      {projectId ? <ResearchBrief projectId={projectId} brief={brief} draft={draft} onChange={onBriefChange} /> : null}
    </section>
  );
}
