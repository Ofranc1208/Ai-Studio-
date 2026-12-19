import { STEP_STATE_LABEL, type StepState } from "@/lib/projects/steps";

/** One colour per step status, used by the home rows, the project stepper and the legend. */
export const STEP_DOT: Record<StepState, string> = {
  todo: "bg-ink-600",
  "not-required": "bg-zinc-500",
  progress: "bg-brass-400",
  review: "bg-sky-400",
  blocked: "bg-red-400",
  ready: "bg-emerald-400/30 ring-1 ring-inset ring-emerald-400",
  done: "bg-emerald-400",
};

export const STEP_RING: Record<StepState, string> = {
  todo: "border-ink-500 text-zinc-500",
  "not-required": "border-zinc-500 text-zinc-400",
  progress: "border-brass-400 text-brass-300",
  review: "border-sky-400 text-sky-300",
  blocked: "border-red-400 text-red-300",
  ready: "border-emerald-400 text-emerald-300",
  done: "border-emerald-400 bg-emerald-400 text-ink-950",
};

const ORDER: StepState[] = ["todo", "not-required", "progress", "review", "blocked", "ready", "done"];

/** What each colour means. */
export function StepLegend({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 ${className}`} aria-label="Step status legend">
      {ORDER.map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5"><span className={`h-1.5 w-4 rounded-full ${STEP_DOT[s]}`} />{STEP_STATE_LABEL[s]}</li>
      ))}
    </ul>
  );
}
