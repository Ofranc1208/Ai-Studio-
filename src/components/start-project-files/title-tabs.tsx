"use client";

import type { EvalResult } from "@/lib/projects/start/evaluate";
import type { TopicId } from "@/lib/projects/start/evaluate-files/contract";
import { Chip } from "../ui";

function topicId(index: number): TopicId {
  return String(index + 1).padStart(2, "0") as TopicId;
}

/** Horizontal title tabs for Explore results. */
export function TitleTabs({
  viewIndex,
  pick,
  evalFresh,
  evaluation,
  onViewChange,
}: {
  viewIndex: number;
  pick: number | null;
  evalFresh: boolean;
  evaluation: EvalResult | null;
  onViewChange: (index: number) => void;
}) {
  return (
    <div role="tablist" aria-label="Story titles" className="flex flex-wrap gap-2">
      {([0, 1, 2] as const).map((i) => {
        const id = topicId(i);
        const scored = evalFresh ? evaluation?.topics.find((t) => t.id === id) : undefined;
        const recommended = evalFresh && evaluation?.recommendedId === id;
        const selected = pick === i;
        const active = viewIndex === i;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`title-tab-${id}`}
            aria-selected={active}
            aria-controls={`title-panel-${id}`}
            onClick={() => onViewChange(i)}
            className={`flex min-w-[5.5rem] flex-col items-start gap-1 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass-500/50 ${active ? "border-brass-500 bg-brass-500/15" : "border-ink-700 bg-ink-900/40 hover:border-brass-500/50"}`}
          >
            <span className="font-mono text-xs font-semibold tracking-wide text-brass-400">{id}</span>
            <span className="flex flex-wrap items-center gap-1">
              {scored?.evaluated && scored.overall != null ? (
                <span className="text-xs tabular-nums text-zinc-300">{scored.overall.toFixed(1)}</span>
              ) : (
                <span className="text-xs text-zinc-600">—</span>
              )}
              {recommended ? <Chip tone="brass">Recommended</Chip> : null}
              {selected ? <Chip tone="ok">Selected</Chip> : null}
              {scored?.evaluated && scored.eligible === false ? <Chip tone="warn">Ineligible</Chip> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}