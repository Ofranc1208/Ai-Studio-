"use client";

import type { ReactNode } from "react";

/**
 * Bottom row of the Creative Studio workspace: stage context on the left,
 * the primary continuation on the right. Advancing only changes the visible stage.
 */
export function WorkspaceFooter({ context, hint, action }: { context: string; hint?: string; action: ReactNode }) {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-700/80 pt-4">
      <p className="min-w-0 text-xs text-zinc-500">
        <span>Creative Studio · {context}</span>
        {hint ? <span className="block text-zinc-400 sm:ml-2 sm:inline">{hint}</span> : null}
      </p>
      {action}
    </footer>
  );
}

export const CONTINUE_PILL = "btn-primary h-10 rounded-full px-5 text-sm hover:text-ink-950";
