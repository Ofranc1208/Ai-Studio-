"use client";

import type { EvalResult } from "@/lib/projects/start/evaluate";
import type { TopicId } from "@/lib/projects/start/evaluate-files/contract";
import { Chip } from "../ui";
import { Collapsible } from "./collapsible";
import { EvalDetail, EvalDiagnostic } from "./eval-detail";

/**
 * Left column of the Master Content Brief workspace: the confirmed story, title,
 * Sol's evaluation, and the company. Read-only reference; the story is shown verbatim.
 */
export function CreativeFoundation({
  title,
  pick,
  story,
  storyOrigin,
  direction,
  brandName,
  evaluation,
  evalFresh,
}: {
  title: string;
  pick: number;
  story: string;
  storyOrigin: "" | "model" | "owner";
  direction: string;
  brandName: string;
  evaluation: EvalResult | null;
  evalFresh: boolean;
}) {
  const pickId = String(pick + 1).padStart(2, "0") as TopicId;
  const scored = evalFresh && evaluation?.source === "model" ? evaluation.topics.find((t) => t.id === pickId) : undefined;
  const recommendedId = evalFresh ? evaluation?.recommendedId ?? null : null;

  return (
    <aside aria-label="Creative foundation" className="panel space-y-4 p-5">
      <div className="space-y-2">
        <p className="eyebrow">Creative foundation</p>
        <h2 className="text-lg font-semibold leading-snug tracking-tight text-zinc-50">{title}</h2>
        <p className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-emerald-300">✓ Story and title confirmed</span>
          <span className="text-zinc-500">Title {pickId}</span>
          {recommendedId ? (
            <span className="text-zinc-500">· Sol recommended {recommendedId}{recommendedId === pickId ? " (your pick)" : ""}</span>
          ) : null}
        </p>
      </div>

      <div className="border-t border-ink-700/80 pt-3">
        <Collapsible
          label="Original story"
          meta={
            <>
              {storyOrigin === "model" ? <Chip tone="brass">From model</Chip> : storyOrigin === "owner" ? <Chip tone="ok">Your story</Chip> : null}
              <span className="text-xs tabular-nums text-zinc-500">{story.trim().length.toLocaleString()} characters</span>
            </>
          }
        >
          <p className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap pr-1 text-sm leading-relaxed text-zinc-200">{story}</p>
          {direction.trim() ? (
            <p className="mt-3 text-xs text-zinc-500"><span className="font-medium text-zinc-400">Owner direction: </span>{direction.trim()}</p>
          ) : null}
        </Collapsible>
      </div>

      <div className="border-t border-ink-700/80 pt-3">
        <Collapsible
          label="Sol's evaluation"
          meta={
            scored?.evaluated && scored.overall != null ? (
              <>
                <Chip tone="brass">{scored.overall.toFixed(1)}</Chip>
                {scored.eligible === false ? <Chip tone="warn">Ineligible</Chip> : null}
              </>
            ) : (
              <span className="text-xs text-zinc-500">Not loaded</span>
            )
          }
        >
          {evalFresh && evaluation ? (
            evaluation.source === "model" ? (
              <div className="space-y-4">
                <p className="text-sm leading-relaxed text-zinc-300">{evaluation.explanation}</p>
                <EvalDetail topic={scored} />
                <EvalDiagnostic text={evaluation.modelComparison} />
              </div>
            ) : (
              <p className="text-sm text-zinc-400">{evaluation.note ?? evaluation.explanation}</p>
            )
          ) : (
            <p className="text-sm text-zinc-500">No Sol evaluation is loaded for these titles in this session.</p>
          )}
        </Collapsible>
      </div>

      <div className="space-y-0.5 border-t border-ink-700/80 pt-3">
        <p className="eyebrow">Company</p>
        <p className="text-sm font-semibold text-zinc-100">{brandName}</p>
      </div>
    </aside>
  );
}
