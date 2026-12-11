"use client";

import type { ReactNode } from "react";
import { Chip } from "@/components/ui";
import { BriefReference } from "./brief-reference";
import type { PlatformContext } from "./types";

/**
 * Shared shell for a platform whose content generation is not implemented yet.
 * Layout only: it shows no drafts, runs no generation, and records no approval.
 */
export function ReservedWorkspace({
  context,
  name,
  format,
  firstUp = false,
  children,
}: {
  context: PlatformContext;
  name: string;
  /** One line, owned by the platform folder, saying what this platform's output will be. */
  format: string;
  firstUp?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold tracking-tight text-zinc-50">{name}</h3>
          <p className="mt-0.5 text-sm text-zinc-400">{format}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {firstUp ? <Chip tone="brass">First to be developed</Chip> : null}
          <Chip tone="muted">Not yet implemented</Chip>
        </div>
      </header>

      <div className="rounded-xl border border-dashed border-ink-600 px-6 py-10 text-center">
        <p className="text-sm font-medium text-zinc-200">No {name} content has been generated.</p>
        <p className="mx-auto mt-1 max-w-xl text-sm text-zinc-500">
          {name} writing, generation, and evaluation are not built yet. This workspace is reserved so that work can be
          added here on its own, starting from the approved Master Content Brief below.
        </p>
        {children ? <div className="mx-auto mt-4 max-w-xl text-left text-sm text-zinc-400">{children}</div> : null}
      </div>

      <BriefReference context={context} />
    </div>
  );
}
