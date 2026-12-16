"use client";

import type { EvalResult } from "@/lib/projects/start/evaluate";
import type { TopicId } from "@/lib/projects/start/evaluate-files/contract";
import { Chip } from "../ui";
import { Collapsible } from "./collapsible";
import { EvalDetail, EvalDiagnostic } from "./eval-detail";

/** Compact Sol recommendation with progressive disclosure. Opening a section never calls Sol. */
export function EvalSummary({
  evaluation,
  viewIndex,
}: {
  evaluation: EvalResult;
  viewIndex: number;
}) {
  const viewId = String(viewIndex + 1).padStart(2, "0") as TopicId;
  const viewTopic = evaluation.topics.find((t) => t.id === viewId);
  const winner = evaluation.recommendedId ? evaluation.topics.find((t) => t.id === evaluation.recommendedId) : undefined;

  if (evaluation.source !== "model") {
    return <p className="text-sm text-zinc-400">{evaluation.note ?? evaluation.explanation}</p>;
  }

  return (
    <Collapsible
      framed
      defaultOpen
      label="Sol recommendation"
      meta={
        evaluation.recommendedId ? (
          <>
            <span className="text-sm font-semibold tabular-nums text-zinc-50">Title {evaluation.recommendedId}</span>
            {winner?.overall != null ? <span className="text-xs tabular-nums text-zinc-400">{winner.overall.toFixed(1)} overall</span> : null}
            {winner?.eligible === false ? <Chip tone="warn">Ineligible winner</Chip> : <Chip tone="brass">Sol’s pick, not confirmed.</Chip>}
          </>
        ) : (
          <span className="text-sm font-semibold text-zinc-50">No title qualified</span>
        )
      }
    >
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-zinc-300">{evaluation.explanation}</p>
        {winner ? (
          <p className="text-xs text-zinc-400">
            <span className="font-medium text-zinc-300">Verification: </span>
            {winner.credibilityNote}
            {winner.eligible === false ? " · Marked ineligible for production." : ""}
          </p>
        ) : null}
        <Collapsible label={<span className="text-xs text-brass-300">Detailed evaluation for title {viewId}</span>} className="border-t border-ink-700/80 pt-3">
          <EvalDetail topic={viewTopic} />
          <EvalDiagnostic text={evaluation.modelComparison} className="mt-4" />
        </Collapsible>
      </div>
    </Collapsible>
  );
}
