"use client";

import type { ReactNode } from "react";
import type { DepartmentId } from "./types";

export function DepartmentRow({
  index,
  item,
  selected,
  expanded,
  detail,
  stateLabel,
  tone,
  actionLabel,
  actionDisabled,
  onSelect,
  onAction,
  children,
}: {
  index: number;
  item: { id: DepartmentId; title: string; duty: string };
  selected: boolean;
  expanded?: boolean;
  detail: string;
  stateLabel: string;
  tone: "ok" | "warn" | "brass" | "muted";
  actionLabel: string | null;
  actionDisabled: boolean;
  onSelect: () => void;
  onAction: () => void;
  children?: ReactNode;
}) {
  const toneClass = tone === "ok" ? "text-emerald-300" : tone === "warn" ? "text-amber-200" : tone === "brass" ? "text-brass-300" : "text-zinc-400";
  return (
    <div className="space-y-3">
      <div className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${selected ? "border-brass-500/60 bg-brass-500/10" : "border-ink-700"}`}>
        <button
          type="button"
          aria-pressed={selected}
          aria-expanded={Boolean(expanded)}
          className="min-w-0 flex-1 text-left"
          onClick={onSelect}
        >
          <span className="text-xs text-zinc-500" aria-hidden="true">{expanded ? "▾" : "▸"}</span>
          <span className="ml-2 text-xs text-zinc-500">{String(index + 1).padStart(2, "0")}</span>
          <span className="ml-2 text-sm font-medium text-zinc-50">{item.title}</span>
          <span className="mt-0.5 block text-xs text-zinc-400">{detail}</span>
        </button>
        <span className={`shrink-0 text-xs ${toneClass}`}>{stateLabel}</span>
        {actionLabel ? (
          <button
            type="button"
            className="btn-primary h-10 shrink-0 px-4 text-sm"
            disabled={actionDisabled}
            onClick={onAction}
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
      {children}
    </div>
  );
}
