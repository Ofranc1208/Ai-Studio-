import type { ReactNode } from "react";

/** Honest notice for a stage whose inputs do not exist yet. It never fabricates state. */
export function StageGate({ title, needs, action }: { title: string; needs: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-[16rem] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-ink-600 px-6 py-12 text-center">
      <p className="eyebrow">{title}</p>
      <p className="max-w-md text-sm text-zinc-300">{needs}</p>
      {action}
    </div>
  );
}
