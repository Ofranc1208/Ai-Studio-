"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { STEP_STATE_LABEL, type StepId, type StepStatus } from "@/lib/projects/progress";
import { STEP_RING, StepLegend } from "./step-status";
import { confirmLeave } from "@/lib/ui/unsaved";

const ROUTE: Record<StepId, string> = { brand: "brand", cast: "cast", scenes: "scenes", story: "story", storyboard: "storyboard", production: "production", render: "render" };

function activeStep(path: string): StepId | null {
  const seg = path.split("/")[3] ?? "";
  if (seg === "shots" || seg === "review") return "storyboard";
  return (["brand", "cast", "scenes", "story", "storyboard", "production", "render"] as const).find((s) => s === seg) ?? null;
}

/** The project step bar: state per step, the current step highlighted, and what blocks it. */
export function ProjectStepper({ projectId, steps, next }: { projectId: string; steps: StepStatus[]; next: StepId }) {
  const path = usePathname();
  const active = activeStep(path);
  const cur = steps.find((s) => s.id === active) ?? null;
  const nextStep = steps.find((s) => s.id === next);
  return (
    <div className="panel overflow-hidden p-0">
      <ol className="flex snap-x overflow-x-auto xl:grid xl:grid-cols-7 xl:overflow-visible" data-testid="step-bar">
        {steps.map((s, i) => {
          const on = s.id === active;
          const ring = STEP_RING[s.state];
          return (
            <li key={s.id} className="relative min-w-[9.5rem] shrink-0 snap-start xl:min-w-0" data-step={s.id}>
              <Link href={`/projects/${projectId}/${ROUTE[s.id]}`} onClick={(e) => { if (!on && !confirmLeave()) e.preventDefault(); }} className={`flex h-full items-start gap-2.5 px-3 py-3 transition hover:bg-ink-800/70 ${on ? "bg-ink-800" : ""}`}>
                <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold ${ring}`}>{s.state === "done" ? "✓" : i + 1}</span>
                <span className="min-w-0">
                  <span className={`block whitespace-nowrap text-sm font-semibold ${on ? "text-zinc-50" : "text-zinc-300"}`}>{s.label}{s.id === next && s.state !== "done" ? <span className="ml-1.5 rounded bg-brass-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brass-300">next</span> : null}</span>
                  <span className="hidden truncate text-xs text-zinc-500 sm:block" title={`${STEP_STATE_LABEL[s.state]} · ${s.summary}`}>{STEP_STATE_LABEL[s.state]} · {s.summary}</span>
                </span>
              </Link>
              {on ? <span className="absolute inset-x-0 bottom-0 h-0.5 bg-brass-400" /> : null}
            </li>
          );
        })}
      </ol>
      {cur ? (
        <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-t px-4 py-2 text-xs ${cur.blockers.length ? "border-amber-500/20 bg-amber-500/[0.06] text-amber-200" : "border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-200"}`}>
          {cur.blockers.length ? (
            <><span className="font-semibold uppercase tracking-wide">To finish {cur.label.toLowerCase()}</span>{cur.blockers.map((b) => <span key={b}>• {b}</span>)}</>
          ) : (
            <span className="font-semibold uppercase tracking-wide">{cur.label}: {STEP_STATE_LABEL[cur.state]}</span>
          )}
          <NextStepButton projectId={projectId} steps={steps} next={next} className="ml-auto" />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-ink-700 px-4 py-2 text-xs text-zinc-400">
          <span>{nextStep && nextStep.state !== "done" ? <>Next up: <span className="text-brass-300">{nextStep.label}</span> · {nextStep.summary}</> : "Every step is done."}</span>
          <NextStepButton projectId={projectId} steps={steps} next={next} className="ml-auto" />
        </div>
      )}
      <StepLegend className="border-t border-ink-700 px-4 py-1.5" />
    </div>
  );
}

/**
 * The one "next step" button of a project page: the step after the one you are on (or, off the
 * step pages, the step that needs you next). Solid when the current step is finished, quiet when
 * something there is still open. Nothing on the last step once it is done.
 */
export function NextStepButton({ projectId, steps, next, className = "" }: { projectId: string; steps: StepStatus[]; next: StepId; className?: string }) {
  const path = usePathname();
  const active = activeStep(path);
  const idx = steps.findIndex((s) => s.id === active);
  const cur = idx >= 0 ? steps[idx]! : null;
  const target = cur ? steps[idx + 1] : steps.find((s) => s.id === next);
  if (!target) return cur && !cur.blockers.length ? <span className={`text-xs text-emerald-200 ${className}`}>All steps done</span> : null;
  const open = cur ? cur.blockers.length > 0 : false;
  return (
    <Link
      href={`/projects/${projectId}/${ROUTE[target.id]}`}
      onClick={(e) => { if (!confirmLeave()) e.preventDefault(); }}
      title={open ? `Some things on ${cur!.label} are still open; you can come back.` : undefined}
      className={`${open ? "btn-secondary" : "btn-primary hover:text-ink-950"} px-3 py-1.5 text-xs ${className}`}
    >
      Next: {target.label} →
    </Link>
  );
}

/** Same button at the bottom of long step pages, so you never scroll back up to continue. */
export function ProjectNextBar({ projectId, steps, next }: { projectId: string; steps: StepStatus[]; next: StepId }) {
  const path = usePathname();
  const idx = steps.findIndex((s) => s.id === activeStep(path));
  if (idx < 0 || idx >= steps.length - 1) return null;
  const cur = steps[idx]!;
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-900 px-4 py-3">
      <p className="text-sm text-zinc-400">{cur.blockers.length ? <>Still open on {cur.label}: {cur.blockers.join(", ")}.</> : <>{cur.label} is complete.</>}</p>
      <NextStepButton projectId={projectId} steps={steps} next={next} />
    </div>
  );
}
