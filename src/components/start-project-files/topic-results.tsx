"use client";

import type { ExploreResult } from "@/lib/projects/start/discover";
import type { EvalResult } from "@/lib/projects/start/evaluate";
import { Chip } from "../ui";
import { Collapsible } from "./collapsible";
import { EvalSummary } from "./eval-summary";
import { TitlePanel } from "./title-panel";
import { TitleTabs } from "./title-tabs";

/** Headlines, recommendation, and confirm. The brief itself opens in the Master Brief stage. */
export function TopicResults({
  explore,
  evaluation,
  evalFresh,
  pick,
  evalBusy,
  busy,
  saving,
  projectId,
  viewIndex,
  onViewChange,
  onChoose,
  onEvaluate,
  onConfirm,
}: {
  explore: ExploreResult;
  evaluation: EvalResult | null;
  evalFresh: boolean;
  viewIndex: number;
  onViewChange: (index: number) => void;
  pick: number | null;
  evalBusy: boolean;
  busy: boolean;
  saving: boolean;
  projectId: string | null;
  onChoose: (index: number) => void;
  onEvaluate: () => void;
  onConfirm: () => void;
}) {
  const title = explore.topics[viewIndex];
  const showTitles = explore.topics.length === 3;
  const sourceNote = explore.source === "model" ? "" : explore.source === "off" ? "model off" : "not from the model";

  return (
    <section className="space-y-4" aria-live="polite">
      <Collapsible
        defaultOpen
        label="Suggested story titles"
        meta={
          <>
            {sourceNote ? <span className="text-xs text-zinc-500">{sourceNote}</span> : null}
            {pick !== null ? <Chip tone="ok">Selected {String(pick + 1).padStart(2, "0")}</Chip> : null}
          </>
        }
        actions={
          showTitles ? (
            <button type="button" onClick={onEvaluate} disabled={evalBusy} className="btn-secondary h-9 px-3 text-sm">
              {evalBusy ? "Evaluating…" : "Recommend best title"}
            </button>
          ) : null
        }
      >
        <div className="space-y-4">
          {explore.note ? <p className="text-sm text-amber-200/90">{explore.note}</p> : null}
          {showTitles ? (
            <>
              <TitleTabs
                viewIndex={viewIndex}
                pick={pick}
                evalFresh={evalFresh}
                evaluation={evaluation}
                onViewChange={onViewChange}
              />
              {title ? (
                <TitlePanel viewIndex={viewIndex} title={title} pick={pick} onSelect={() => onChoose(viewIndex)} />
              ) : null}
            </>
          ) : null}
        </div>
      </Collapsible>

      {showTitles && evalFresh && evaluation ? <EvalSummary evaluation={evaluation} viewIndex={viewIndex} /> : null}

      {pick !== null && explore.topics[pick] ? (
        <div className="panel space-y-3 border-brass-500/30 bg-brass-500/5 p-4">
          <p className="text-sm text-emerald-300">
            Selected {String(pick + 1).padStart(2, "0")}. Confirming keeps this story and saves the title. It does not start a film.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onConfirm} disabled={busy || saving} className="btn-primary h-9 px-4 text-sm">
              {projectId ? "Story saved" : saving ? "Saving…" : "Confirm story and title"}
            </button>
            {projectId ? <span className="text-xs text-zinc-500">Use Continue → below to open the Master Brief.</span> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
