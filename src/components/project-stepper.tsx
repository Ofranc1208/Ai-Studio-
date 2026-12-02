"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { StepId, StepStatus } from "@/lib/projects/progress";

const ROUTE: Record<StepId, string> = { cast: "cast", story: "story", storyboard: "storyboard", production: "production", render: "render" };

function activeStep(path: string): StepId | null {
  const seg = path.split("/")[3] ?? "";
  if (seg === "shots" || seg === "review") return "storyboard";
  return (["cast", "story", "storyboard", "production", "render"] as const).find((s) => s === seg) ?? null;
}

/** The project step bar: state per step, the current step highlighted, and what blocks it. */
export function ProjectStepper({ projectId, steps, next }: { projectId: string; steps: StepStatus[]; next: StepId }) {
  const path = usePathname();
  const active = activeStep(path);
  const cur = steps.find((s) => s.id === active) ?? null;
  const nextStep = steps.find((s) => s.id === next);
  return (
    <div className="panel overflow-hidden p-0">
      <ol className="grid grid-cols-5">
        {steps.map((s, i) => {
          const on = s.id === active;
          const ring = s.state === "done" ? "border-emerald-400 bg-emerald-400 text-ink-950" : s.state === "progress" ? "border-brass-400 text-brass-300" : "border-ink-500 text-zinc-500";
          return (
            <li key={s.id} className="relative">
              <Link href={`/projects/${projectId}/${ROUTE[s.id]}`} className={`flex h-full items-start gap-3 px-4 py-3.5 transition hover:bg-ink-800/70 ${on ? "bg-ink-800" : ""}`}>
                <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold ${ring}`}>{s.state === "done" ? "✓" : i + 1}</span>
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold ${on ? "text-zinc-50" : "text-zinc-300"}`}>{s.label}{s.id === next && s.state !== "done" ? <span className="ml-1.5 rounded bg-brass-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brass-300">next</span> : null}</span>
                  <span className="block truncate text-xs text-zinc-500" title={s.summary}>{s.summary}</span>
                </span>
              </Link>
              {on ? <span className="absolute inset-x-0 bottom-0 h-0.5 bg-brass-400" /> : null}
            </li>
          );
        })}
      </ol>
      {cur ? (
        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-4 py-2 text-xs ${cur.blockers.length ? "border-amber-500/20 bg-amber-500/[0.06] text-amber-200" : "border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-200"}`}>
          {cur.blockers.length ? (
            <><span className="font-semibold uppercase tracking-wide">To finish {cur.label.toLowerCase()}</span>{cur.blockers.map((b) => <span key={b}>• {b}</span>)}</>
          ) : (
            <><span className="font-semibold uppercase tracking-wide">{cur.label} complete</span>{nextStep && nextStep.id !== cur.id && nextStep.state !== "done" ? <Link className="text-emerald-200 underline" href={`/projects/${projectId}/${ROUTE[nextStep.id]}`}>Continue to {nextStep.label} →</Link> : null}</>
          )}
        </div>
      ) : null}
    </div>
  );
}
