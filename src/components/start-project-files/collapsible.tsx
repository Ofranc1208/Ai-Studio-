"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * Presentation-only disclosure for Creative Studio panels.
 * Opening or closing never fetches, saves, or changes project data.
 * Closed content stays mounted (hidden) so inner view state is kept.
 */
export function Collapsible({
  label,
  meta,
  actions,
  defaultOpen = false,
  framed = false,
  className = "",
  children,
}: {
  label: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  defaultOpen?: boolean;
  framed?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <div className={`${framed ? "panel p-4" : ""} ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={bodyId}
          className="group -mx-1 flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass-500/50"
        >
          <Chevron open={open} />
          <span className="text-sm font-medium text-zinc-100 group-hover:text-brass-300">{label}</span>
          {meta ? <span className="flex min-w-0 flex-wrap items-center gap-1.5">{meta}</span> : null}
        </button>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div id={bodyId} hidden={!open} className="pt-3">
        {children}
      </div>
    </div>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform group-hover:text-brass-300 ${open ? "rotate-90" : ""}`}
    >
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
