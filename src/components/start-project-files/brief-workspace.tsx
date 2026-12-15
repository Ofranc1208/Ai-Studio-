"use client";

import type { ReactNode } from "react";

/**
 * Design 01 editorial workspace for the Master Content Brief (Creative Studio → Master Brief stage):
 * reference column on the left (~39%), content development on the right (~61%).
 * Panels stack below the lg breakpoint. Stage navigation lives in creative-studio/stage-tabs.tsx.
 */
export function BriefWorkspace({ foundation, development, tools }: { foundation: ReactNode; development: ReactNode; tools?: ReactNode }) {
  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <div>
          <h2 className="text-xl font-medium tracking-tight text-zinc-100">Master Content Brief</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Develop one researched creative foundation for every platform.
          </p>
        </div>
        {tools}
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,39fr)_minmax(0,61fr)]">
        <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">{foundation}</div>
        <div className="min-w-0">{development}</div>
      </div>
    </div>
  );
}
