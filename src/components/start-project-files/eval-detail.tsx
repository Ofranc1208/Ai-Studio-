"use client";

import { CRITERIA, type TopicScore } from "@/lib/projects/start/evaluate-files/contract";
import { CRITERION_LABELS, ScoreBar } from "./score-bar";

/** Per-title scoring breakdown for the active tab only. */
export function EvalDetail({ topic }: { topic: TopicScore | undefined }) {
  if (!topic) {
    return <p className="text-sm text-zinc-500">No evaluation for this title yet.</p>;
  }
  if (!topic.evaluated || !topic.scores) {
    return <p className="text-sm text-zinc-400">{topic.credibilityNote || "This title was not scored."}</p>;
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {CRITERIA.map((key) => (
          <ScoreBar key={key} label={CRITERION_LABELS[key] ?? key} score={topic.scores![key]} note={topic.notes[key]} />
        ))}
      </div>
      <section className="space-y-1 border-t border-ink-700/80 pt-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Story and title assessment</h4>
        <p className="text-sm leading-relaxed text-zinc-300">{topic.assessment || "—"}</p>
      </section>
      <section className="space-y-1 border-t border-ink-700/80 pt-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Factual verification and eligibility</h4>
        <p className="text-sm leading-relaxed text-zinc-300">
          {topic.eligible === false ? <span className="text-amber-200/90">Not eligible. </span> : null}
          {topic.credibilityNote || "—"}
        </p>
      </section>
    </div>
  );
}
/** Sol's model comparison, kept apart from the recommendation itself. */
export function EvalDiagnostic({ text, className = "" }: { text: string | undefined; className?: string }) {
  if (!text?.trim()) return null;
  return (
    <details className={`text-xs text-zinc-500 ${className}`}>
      <summary className="cursor-pointer text-zinc-400 hover:text-zinc-300">Evaluator diagnostic (not used for the recommendation)</summary>
      <p className="mt-2 leading-relaxed text-zinc-400">{text}</p>
    </details>
  );
}
